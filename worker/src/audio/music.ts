/**
 * Procedural score. Everything is derived from the spec and its timeline, so a re-render is bit-identical.
 *
 * Grid: one beat = timeline.framesPerBeat video frames (exactly beatSamples = framesPerBeat * 1600 samples),
 * so every scene cut lands on a beat. Bars are 4 beats, counted from the drop scene's first frame, which is
 * always a downbeat. The effective tempo is 1800 / framesPerBeat bpm (= spec.music.bpm when it divides evenly).
 *
 * Form, following the scenes:
 *   intro    scenes before the drop: hook is sparse (pad + keys motif), problem adds a soft pulse
 *   build    the last 2 bars (1 bar when short) before the drop: kick, snare roll, opening filter, pitch riser,
 *            then a half-beat gap
 *   drop     full groove, crash and sub boom exactly on the drop scene's first frame
 *   groove   energy follows the scene types (prompt lighter, feature-grid / stat / cta at peak)
 *   break    a tagline after the drop strips back to pad + motif, with a fill into what follows
 *   cadence  the beats before logo-outro sit on the dominant
 *   ending   logo-outro: a resolved tonic chord with sub, crash and a reverb tail, faded out with the picture
 */
import { scheduleScene, type SceneType, type Timeline, type VideoSpec } from "@mintframe/spec";
import {
  Biquad,
  SAMPLES_PER_FRAME,
  SR,
  addPanned,
  addStereo,
  adsr,
  between,
  clamp,
  dcBlock,
  filter,
  filter4,
  glide,
  hash,
  mtof,
  osc,
  perc,
  pingPong,
  pumpEnvelope,
  reverb,
  rng,
  saturate,
  sec,
  stereo,
  supersaw,
  sweep,
  white,
  type Stereo,
} from "./synth.js";

export type Mood = VideoSpec["music"]["mood"];
export type Phase = "intro" | "build" | "gap" | "groove" | "break" | "cadence" | "ending";

interface ChordDef {
  /** Root, semitones above the tonic. */
  root: number;
  /** Intervals above the chord root. */
  iv: number[];
}

const Q: Record<string, number[]> = {
  M: [0, 4, 7],
  m: [0, 3, 7],
  m7: [0, 3, 7, 10],
  M7: [0, 4, 7, 11],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  m9: [0, 3, 7, 10, 14],
  sus4: [0, 5, 7],
};
const ch = (root: number, q: keyof typeof Q): ChordDef => ({ root, iv: Q[q] });

interface MoodDef {
  mode: "minor" | "major";
  /** Tonic pitch classes to pick from (deterministically, by brand). */
  keys: number[];
  progression: ChordDef[];
  /** Bars per chord. */
  chordBars: number;
  cadence: ChordDef;
  final: ChordDef;
  pump: number;
  swing: number;
}

const MOODS: Record<Mood, MoodDef> = {
  // Am7 - Fmaj7 - C(add9) - G
  driving: { mode: "minor", keys: [9, 4, 2, 7, 0], progression: [ch(0, "m7"), ch(8, "M7"), ch(3, "add9"), ch(10, "M")], chordBars: 1, cadence: ch(7, "M"), final: ch(0, "madd9"), pump: 0.55, swing: 0 },
  // C(add9) - G - Am7 - Fmaj7
  uplifting: { mode: "major", keys: [0, 2, 5, 7, 9], progression: [ch(0, "add9"), ch(7, "M"), ch(9, "m7"), ch(5, "M7")], chordBars: 1, cadence: ch(7, "sus4"), final: ch(0, "add9"), pump: 0.5, swing: 0 },
  // Dm9 - Gm7 - Bbmaj7 - Am7, two bars each
  minimal: { mode: "minor", keys: [2, 9, 4, 0, 7], progression: [ch(0, "m9"), ch(5, "m7"), ch(8, "M7"), ch(7, "m7")], chordBars: 2, cadence: ch(7, "M"), final: ch(0, "madd9"), pump: 0.3, swing: 0.08 },
  // i - VI - iv - V, two bars each
  cinematic: { mode: "minor", keys: [2, 9, 4, 0, 5], progression: [ch(0, "m"), ch(8, "M"), ch(5, "m"), ch(7, "M")], chordBars: 2, cadence: ch(7, "M"), final: ch(0, "madd9"), pump: 0.2, swing: 0 },
};

/** Groove energy per scene type after the drop (0..1). */
const ENERGY: Record<SceneType, number> = {
  hook: 0.6,
  problem: 0.55,
  "logo-reveal": 1,
  prompt: 0.64,
  "agent-working": 0.74,
  "ui-showcase": 0.86,
  "feature-demo": 0.82,
  "feature-grid": 0.92,
  stat: 0.95,
  tagline: 0.4,
  cta: 0.95,
  "logo-outro": 0,
};

export interface BeatInfo {
  beat: number;
  sceneIndex: number;
  sceneType: SceneType;
  phase: Phase;
  energy: number;
  chord: ChordDef;
  /** Beat position in the bar (0 = downbeat), relative to the drop grid. */
  barPos: number;
  /** True on the last beat of a scene when the next scene raises the energy (drum fill). */
  fill: boolean;
}

export interface MusicPlan {
  mood: Mood;
  /** Effective tempo: 1800 / framesPerBeat. */
  bpm: number;
  framesPerBeat: number;
  beatSamples: number;
  totalBeats: number;
  totalSamples: number;
  dropBeat: number;
  dropSceneId: string | null;
  buildStartBeat: number;
  endingBeat: number;
  /** Absolute sample where the closing fade starts (logo-outro fadeOutStart). */
  fadeStartSample: number;
  tonic: number;
  beats: BeatInfo[];
  seed: number;
}

const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** The scene that carries the drop: music.dropSceneId, else the logo-reveal, else the second scene. */
export function dropSceneIndex(spec: VideoSpec): number {
  const byId = spec.music.dropSceneId ? spec.scenes.findIndex((s) => s.id === spec.music.dropSceneId) : -1;
  if (byId >= 0) return byId;
  const logo = spec.scenes.findIndex((s) => s.type === "logo-reveal");
  if (logo >= 0) return logo;
  return Math.min(1, spec.scenes.length - 1);
}

export function planMusic(spec: VideoSpec, timeline: Timeline): MusicPlan {
  const mood = spec.music.mood;
  const def = MOODS[mood];
  const fpb = timeline.framesPerBeat;
  const beatSamples = fpb * SAMPLES_PER_FRAME;
  const totalBeats = Math.round(timeline.totalFrames / fpb);
  const totalSamples = timeline.totalFrames * SAMPLES_PER_FRAME;
  const seed = hash(`${spec.brand.name}|${mood}`);
  const tonic = def.keys[seed % def.keys.length];

  const sceneBeats = timeline.scenes.map((s) => ({ start: Math.round(s.from / fpb), end: Math.round((s.from + s.durationInFrames) / fpb), type: s.type }));
  const di = dropSceneIndex(spec);
  const dropBeat = sceneBeats[di]?.start ?? 0;
  const buildLen = dropBeat >= 16 ? 8 : dropBeat >= 6 ? 4 : dropBeat;
  const buildStartBeat = dropBeat - buildLen;
  const last = sceneBeats.length - 1;
  const endingBeat = sceneBeats[last].type === "logo-outro" || last > di ? sceneBeats[last].start : totalBeats;

  // closing fade: from the outro's own fade-to-black frame
  let fadeStartSample = Math.max(0, totalSamples - sec(1.2));
  const outroScene = spec.scenes[last];
  if (outroScene && outroScene.type === "logo-outro") {
    const sched = scheduleScene(outroScene, fpb, { brandName: spec.brand.name }) as unknown as { fadeOutStart?: number };
    if (typeof sched.fadeOutStart === "number") {
      fadeStartSample = (timeline.scenes[last].from + sched.fadeOutStart) * SAMPLES_PER_FRAME;
    }
    // the music tail fades over at least 1.6 s (the picture's fade-to-black is shorter), never before the
    // first half second of the ending chord
    const outroStart = timeline.scenes[last].from * SAMPLES_PER_FRAME;
    fadeStartSample = Math.max(outroStart + sec(0.5), Math.min(fadeStartSample, totalSamples - sec(1.6)));
  }

  const sceneEnergy = (idx: number): number => {
    const t = sceneBeats[idx].type;
    if (idx === di) return 1;
    if (idx < di) return t === "hook" ? 0.18 : 0.32;
    return ENERGY[t];
  };

  const beats: BeatInfo[] = [];
  for (let b = 0; b < totalBeats; b++) {
    let si = sceneBeats.findIndex((s) => b >= s.start && b < s.end);
    if (si < 0) si = last;
    const type = sceneBeats[si].type;
    const rel = b - dropBeat;
    const barPos = mod(rel, 4);
    let phase: Phase;
    let energy = sceneEnergy(si);
    if (b >= endingBeat) {
      phase = "ending";
      energy = 0;
    } else if (b < buildStartBeat) {
      phase = "intro";
    } else if (b < dropBeat) {
      phase = "build";
      energy = 0.35 + 0.45 * ((b - buildStartBeat + 1) / Math.max(1, buildLen));
    } else if (si > di && type === "tagline") {
      phase = "break";
    } else {
      phase = "groove";
    }
    if (phase === "groove" && b >= endingBeat - 4 && endingBeat < totalBeats) phase = "cadence";

    // chords: bar grid from the drop, progression index 0 (tonic) on the drop
    let chord: ChordDef;
    if (phase === "ending") chord = def.final;
    else if (b >= endingBeat - 4 && endingBeat < totalBeats && b >= dropBeat) chord = def.cadence;
    else {
      const bar = Math.floor(rel / 4);
      chord = def.progression[mod(Math.floor(bar / def.chordBars), def.progression.length)];
    }
    beats.push({ beat: b, sceneIndex: si, sceneType: type, phase, energy, chord, barPos, fill: false });
  }
  // half a beat of silence before the drop, and fills into rising sections
  for (let b = 0; b < totalBeats; b++) {
    const cur = beats[b];
    const next = beats[b + 1];
    if (!next) continue;
    if (next.sceneIndex !== cur.sceneIndex && cur.phase !== "intro" && cur.phase !== "build") {
      if (next.energy > cur.energy + 0.05 || cur.phase === "break" || next.phase === "ending") cur.fill = true;
    }
  }
  if (dropBeat > 0 && buildLen > 0) beats[dropBeat - 1].phase = "gap"; // the build's last beat: roll, then the gap

  return {
    mood,
    bpm: 1800 / fpb,
    framesPerBeat: fpb,
    beatSamples,
    totalBeats,
    totalSamples,
    dropBeat,
    dropSceneId: spec.scenes[di]?.id ?? null,
    buildStartBeat,
    endingBeat,
    fadeStartSample,
    tonic,
    beats,
    seed,
  };
}

// ---------------------------------------------------------------- pitch helpers

/** The midi note of pitch class `pc` nearest to `center`. */
function nearest(pc: number, center: number): number {
  const base = center - mod(center - pc, 12);
  return center - base > 6 ? base + 12 : base;
}

/** Pad voicing around `center`, close position (natural voice leading from chord to chord). */
function voicing(tonic: number, c: ChordDef, center: number): number[] {
  const notes = c.iv.map((iv) => nearest(mod(tonic + c.root + iv, 12), center));
  return [...new Set(notes)].sort((a, b) => a - b);
}

/** Bass root between G1 (31) and F#2 (42). */
function bassRoot(tonic: number, c: ChordDef): number {
  return 31 + mod(tonic + c.root - 7, 12);
}

const sameChord = (a: ChordDef, b: ChordDef): boolean => a.root === b.root && a.iv.join() === b.iv.join();

// ---------------------------------------------------------------- drum voices

function kickVoice(mood: Mood, r: () => number): Float32Array {
  const p = {
    driving: { f0: 165, f1: 47, tau: 0.032, decay: 0.42, click: 0.32, drive: 1.8 },
    uplifting: { f0: 150, f1: 50, tau: 0.035, decay: 0.38, click: 0.25, drive: 1.5 },
    minimal: { f0: 120, f1: 52, tau: 0.04, decay: 0.3, click: 0.12, drive: 1.2 },
    cinematic: { f0: 95, f1: 40, tau: 0.06, decay: 0.85, click: 0.18, drive: 1.6 },
  }[mood];
  const n = sec(p.decay + 0.05);
  const body = osc("sine", n, glide(n, p.f0, p.f1, p.tau));
  const env = perc(n, 0.0015, p.decay, 1);
  for (let i = 0; i < n; i++) body[i] *= env[i];
  const click = white(sec(0.006), r);
  filter(click, "highpass", 2500);
  for (let i = 0; i < click.length; i++) body[i] += click[i] * p.click * (1 - i / click.length);
  saturate(body, p.drive);
  return body;
}

function snareVoice(r: () => number): Float32Array {
  const n = sec(0.28);
  const tone = osc("sine", n, glide(n, 240, 180, 0.02));
  osc("tri", n, glide(n, 360, 330, 0.02), { out: tone, gain: 0.35 });
  const te = perc(n, 0.001, 0.09);
  const nz = white(n, r);
  filter(nz, "highpass", 900);
  filter(nz, "peak", 3200, 0.8, 4);
  const ne = perc(n, 0.001, 0.2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = tone[i] * te[i] * 0.55 + nz[i] * ne[i] * 0.5;
  return saturate(out, 1.4);
}

function clapVoice(r: () => number): Float32Array {
  const n = sec(0.35);
  const nz = white(n, r);
  filter(nz, "bandpass", 1300, 1.1);
  filter(nz, "highpass", 600);
  const out = new Float32Array(n);
  const bursts = [0, 0.009, 0.018, 0.028];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let e = 0;
    for (let k = 0; k < bursts.length; k++) {
      const dt = t - bursts[k];
      if (dt < 0) continue;
      e = Math.max(e, k < bursts.length - 1 ? Math.exp(-dt / 0.005) : Math.exp(-dt / 0.07));
    }
    out[i] = nz[i] * e * 1.6;
  }
  return out;
}

const HAT_FREQS = [205.3, 304.4, 369.6, 522.7, 540, 800];

function hatVoice(r: () => number, open: boolean): Float32Array {
  const decay = open ? 0.32 : 0.05;
  const n = sec(decay + 0.02);
  const metal = new Float32Array(n);
  for (const f of HAT_FREQS) osc("square", n, f * 1.72, { out: metal, phase: r(), gain: 1 / 6 });
  const nz = white(n, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = metal[i] * 0.6 + nz[i] * 0.5;
  filter(out, "bandpass", 10000, 0.7);
  filter4(out, "highpass", 6500);
  const env = perc(n, 0.0007, decay);
  for (let i = 0; i < n; i++) out[i] *= env[i] * 2.4;
  return out;
}

function shakerVoice(r: () => number): Float32Array {
  const n = sec(0.06);
  const nz = white(n, r);
  filter4(nz, "highpass", 5500);
  const env = perc(n, 0.012, 0.045, 2);
  for (let i = 0; i < n; i++) nz[i] *= env[i];
  return nz;
}

function rimVoice(r: () => number): Float32Array {
  const n = sec(0.08);
  const out = osc("tri", n, 1650);
  osc("sine", n, 480, { out, gain: 0.6 });
  const nz = white(n, r);
  filter(nz, "bandpass", 3500, 2);
  const env = perc(n, 0.0005, 0.035);
  for (let i = 0; i < n; i++) out[i] = (out[i] * 0.5 + nz[i] * 0.6) * env[i];
  return out;
}

function tomVoice(f: number, r: () => number): Float32Array {
  const n = sec(0.6);
  const out = osc("sine", n, glide(n, f * 1.6, f, 0.05));
  const nz = white(n, r);
  filter(nz, "lowpass", 900);
  const env = perc(n, 0.001, 0.5);
  const ne = perc(n, 0.001, 0.06);
  for (let i = 0; i < n; i++) out[i] = out[i] * env[i] + nz[i] * ne[i] * 0.3;
  return saturate(out, 1.6);
}

function crashVoice(r: () => number, decay = 2.2): Stereo {
  const n = sec(decay + 0.1);
  const out = stereo(n);
  for (const ch of [out.L, out.R]) {
    white(n, r, ch);
    for (const f of HAT_FREQS) osc("square", n, f * between(r, 2.9, 3.3), { out: ch, phase: r(), gain: 0.07 });
    filter(ch, "highpass", 3800, 0.6);
    filter(ch, "lowpass", sweep(n, 15000, 6500), 0.5);
    const env = perc(n, 0.002, decay);
    for (let i = 0; i < n; i++) ch[i] *= env[i] * 0.55;
  }
  return out;
}

function subBoom(decay = 1.6): Float32Array {
  const n = sec(decay + 0.05);
  const out = osc("sine", n, glide(n, 72, 31, 0.28));
  const env = perc(n, 0.002, decay);
  for (let i = 0; i < n; i++) out[i] *= env[i];
  return saturate(out, 1.8);
}

// ---------------------------------------------------------------- tonal voices

function bassNote(mood: Mood, midi: number, dur: number, vel: number, r: () => number): Float32Array {
  const f = mtof(midi);
  const n = sec(dur + 0.08);
  const out = new Float32Array(n);
  if (mood === "minimal") {
    osc("sine", n, f, { out });
    osc("tri", n, f * 2, { out, gain: 0.18 });
  } else if (mood === "cinematic") {
    osc("square", n, f, { out, gain: 0.5, pw: 0.42 });
    osc("sine", n, f, { out, gain: 0.7 });
    filter4(out, "lowpass", 420);
  } else {
    osc("saw", n, f, { out, gain: 0.55, phase: r() });
    osc("square", n, f * 1.003, { out, gain: 0.3, phase: r() });
    const fe = perc(n, 0.002, 0.18);
    const cut = new Float32Array(n);
    const base = mood === "driving" ? 210 : 260;
    const amt = mood === "driving" ? 1300 : 900;
    for (let i = 0; i < n; i++) cut[i] = base + amt * fe[i] * vel;
    const bq1 = new Biquad("lowpass", cut[0], 1.3);
    bq1.process(out, cut);
    const bq2 = new Biquad("lowpass", cut[0], 0.7);
    bq2.process(out, cut);
    osc("sine", n, f, { out, gain: 0.55 }); // sub reinforcement
  }
  const env = adsr(n, 0.003, 0.12, 0.8, 0.06, dur);
  for (let i = 0; i < n; i++) out[i] *= env[i] * vel;
  return saturate(out, 1.3);
}

/** Plucked synth (arp/lead): detuned saws + square through a decaying low-pass. */
function pluckNote(midi: number, dur: number, bright: number, vel: number, r: () => number): Float32Array {
  const f = mtof(midi);
  const n = sec(Math.max(dur, 0.12) + 0.25);
  const out = new Float32Array(n);
  osc("saw", n, f * 1.004, { out, gain: 0.4, phase: r() });
  osc("saw", n, f * 0.996, { out, gain: 0.4, phase: r() });
  osc("square", n, f * 2, { out, gain: 0.12, phase: r() });
  const fe = perc(n, 0.001, 0.22);
  const cut = new Float32Array(n);
  for (let i = 0; i < n; i++) cut[i] = 350 + (600 + 5200 * bright) * fe[i];
  new Biquad("lowpass", cut[0], 1.1).process(out, cut);
  const env = adsr(n, 0.002, 0.18, 0.25, 0.12, Math.max(dur, 0.12));
  for (let i = 0; i < n; i++) out[i] *= env[i] * vel;
  return out;
}

/** Two-operator FM electric piano: warm body with a decaying bright tine. */
function keysNote(midi: number, dur: number, vel: number, r: () => number): Float32Array {
  const f = mtof(midi);
  const n = sec(dur + 1.2);
  const out = new Float32Array(n);
  let pc = r(), pm = r(), pt = r();
  const kIdx = Math.exp(-1 / (0.35 * SR));
  const kT = Math.exp(-1 / (0.03 * SR));
  let idx = 1.8 * vel + 0.4;
  let tine = 0.25 * vel;
  for (let i = 0; i < n; i++) {
    const m = Math.sin(2 * Math.PI * pm) * idx;
    out[i] = Math.sin(2 * Math.PI * pc + m) + Math.sin(2 * Math.PI * pt) * tine;
    pc += f / SR;
    pm += f / SR;
    pt += (f * 7.02) / SR;
    idx = 0.25 + (idx - 0.25) * kIdx;
    tine *= kT;
    if (pc > 1) pc -= 1;
    if (pm > 1) pm -= 1;
    if (pt > 1) pt -= 1;
  }
  const env = adsr(n, 0.002, 1.4, 0.35, 0.5, dur);
  for (let i = 0; i < n; i++) out[i] *= env[i] * vel * 0.5;
  return dcBlock(out, 0.999); // ratio-1 FM has a DC sideband
}

/** FM bell: inharmonic ratio for glassy sparkle. */
function bellNote(midi: number, vel: number, r: () => number): Float32Array {
  const f = mtof(midi);
  const n = sec(1.8);
  const out = new Float32Array(n);
  let pc = r(), pm = r();
  let idx = 3;
  const k = Math.exp(-1 / (0.5 * SR));
  for (let i = 0; i < n; i++) {
    out[i] = Math.sin(2 * Math.PI * pc + Math.sin(2 * Math.PI * pm) * idx);
    pc += f / SR;
    pm += (f * 3.5) / SR;
    idx *= k;
    if (pc > 1) pc -= 1;
    if (pm > 1) pm -= 1;
  }
  const env = perc(n, 0.001, 1.7);
  for (let i = 0; i < n; i++) out[i] *= env[i] * vel * 0.35;
  return out;
}

// ---------------------------------------------------------------- motif

interface MotifNote {
  step: number; // 16th step within a 2-bar phrase (0..31)
  len: number; // in 16ths
  degree: number; // chord-tone index (0 root, 1, 2, 3 = octave...)
}

function makeMotif(r: () => number): MotifNote[] {
  const rhythms = [
    [0, 3, 6, 8, 10, 14, 16, 19, 22, 26],
    [0, 2, 4, 7, 10, 12, 16, 18, 20, 24],
    [0, 3, 6, 10, 12, 16, 19, 22, 28],
    [2, 4, 7, 10, 14, 18, 20, 23, 26],
  ];
  const steps = rhythms[Math.floor(r() * rhythms.length)];
  let d = 2 + Math.floor(r() * 2);
  return steps.map((s, i) => {
    const next = steps[i + 1] ?? 32;
    if (i > 0) d = clamp(d + (r() < 0.5 ? -1 : 1) * (r() < 0.25 ? 2 : 1), 0, 5);
    if (i === steps.length - 1) d = r() < 0.5 ? 0 : 2; // phrase ends on a stable tone
    return { step: s, len: Math.max(1, next - s), degree: d };
  });
}

function chordTone(tonic: number, c: ChordDef, degree: number, base: number): number {
  const tones = [...new Set(c.iv.map((iv) => mod(iv, 12)))].sort((a, b) => a - b);
  const oct = Math.floor(degree / tones.length);
  const pc = mod(tonic + c.root + tones[degree % tones.length], 12);
  return nearest(pc, base) + 12 * oct;
}

// ---------------------------------------------------------------- render

interface Buses {
  drums: Stereo;
  bass: Stereo;
  pad: Stereo;
  arp: Stereo;
  keys: Stereo;
  fx: Stereo;
  /** Reverb send. */
  send: Stereo;
}

export interface MusicResult {
  mix: Stereo;
  plan: MusicPlan;
  /** Individual buses after processing (only with keepBuses, for analysis). */
  buses?: Record<string, Stereo>;
}

export function renderMusic(spec: VideoSpec, timeline: Timeline, opts: { keepBuses?: boolean } = {}): MusicResult {
  const plan = planMusic(spec, timeline);
  const { beatSamples: B, totalSamples: N, mood, tonic, beats } = plan;
  const def = MOODS[mood];
  const r = rng(plan.seed);
  const S16 = B / 4;
  const bus = (): Stereo => stereo(N);
  const buses: Buses = { drums: bus(), bass: bus(), pad: bus(), arp: bus(), keys: bus(), fx: bus(), send: bus() };
  const at = (beat: number, step16 = 0): number => Math.round(beat * B + step16 * S16);
  const swingAt = (beat: number, step: number): number => at(beat, step + (step % 2 === 1 ? def.swing * 2 : 0));
  const dropSample = plan.dropBeat * B;
  const gapStart = plan.dropBeat > 0 && plan.buildStartBeat < plan.dropBeat ? dropSample - Math.round(B / 2) : -1;
  const endSample = plan.endingBeat * B;

  // pre-rendered drum voices, a few variants each
  const kicks = [kickVoice(mood, r), kickVoice(mood, r)];
  const snares = [snareVoice(r), snareVoice(r)];
  const claps = [clapVoice(r), clapVoice(r)];
  const hats = [hatVoice(r, false), hatVoice(r, false), hatVoice(r, false)];
  const openHat = hatVoice(r, true);
  const shakers = [shakerVoice(r), shakerVoice(r)];
  const rim = rimVoice(r);
  const toms = [tomVoice(70, r), tomVoice(92, r), tomVoice(120, r)];
  const kickTimes: number[] = [];

  const hit = (b: Stereo, v: Float32Array, pos: number, gain: number, pan = 0, sendAmt = 0): void => {
    if (gapStart >= 0 && pos >= gapStart && pos < dropSample) return; // the gap stays empty
    addPanned(b, v, pos, gain, pan);
    if (sendAmt > 0) addPanned(buses.send, v, pos, gain * sendAmt, pan);
  };
  const kick = (pos: number, vel: number): void => {
    if (gapStart >= 0 && pos >= gapStart && pos < dropSample) return;
    hit(buses.drums, kicks[kickTimes.length % 2], pos, 0.95 * vel);
    kickTimes.push(pos);
  };

  // ------------------------------------------------ drums
  for (const bi of beats) {
    const b = bi.beat;
    const e = bi.energy;
    const hv = () => between(r, 0.8, 1.05);
    if (bi.phase === "ending") continue;

    if (bi.phase === "intro") {
      if (bi.sceneType !== "hook" && e > 0.25) {
        // soft pulse under the problem scene
        if (bi.barPos === 0 || bi.barPos === 2) kick(at(b), 0.42);
        for (let s = 0; s < 4; s++) hit(buses.drums, shakers[s % 2], swingAt(b, s), 0.12 * (s % 2 ? 1 : 0.6), 0.25);
      }
      continue;
    }

    if (bi.phase === "build" || bi.phase === "gap") {
      const k = (b - plan.buildStartBeat) / Math.max(1, plan.dropBeat - plan.buildStartBeat);
      const bw = mood === "minimal" ? 0.55 : 1; // the minimal build stays understated so its drop still lifts
      kick(at(b), (0.5 + 0.3 * k) * bw);
      if (k >= 0.5 && mood !== "minimal") kick(at(b, 2), 0.3 + 0.25 * k);
      // snare (or tom) roll: quarters, then 8ths, then 16ths in the last 2 beats
      const toDrop = plan.dropBeat - b;
      const div = toDrop <= 2 ? 4 : toDrop <= 4 ? 2 : 1;
      for (let s = 0; s < 4; s += 4 / div) {
        const vel = 0.25 + 0.6 * clamp((b + s / 4 - plan.buildStartBeat) / Math.max(1, plan.dropBeat - plan.buildStartBeat), 0, 1);
        if (mood === "cinematic") hit(buses.drums, toms[(s + b) % 3], at(b, s), 0.5 * vel, ((s % 3) - 1) * 0.3, 0.15);
        else hit(buses.drums, snares[s % 2], at(b, s), 0.42 * vel * bw, 0, 0.2);
      }
      for (let s = 1; s < 4; s += 2) hit(buses.drums, hats[s % 3], at(b, s), 0.2 * k, 0.2);
      continue;
    }

    const bp = bi.barPos;
    const dropped = bi.phase !== "break";
    if (mood === "cinematic") {
      if (dropped && e >= 0.55) {
        if (bp === 0) kick(at(b), 1);
        if (bp === 1 && e >= 0.8) kick(at(b, 3), 0.7);
        if (bp === 2) hit(buses.drums, snares[0], at(b), 0.75, 0, 0.45);
        if (e >= 0.85 && (bp === 0 || bp === 2)) hit(buses.drums, toms[0], at(b, 2), 0.35, -0.3, 0.2);
        if (e >= 0.75) for (const s of [0, 2]) hit(buses.drums, hats[(b + s) % 3], at(b, s), 0.22 * hv(), 0.3);
      } else if (bi.phase === "break") {
        if (bp === 0) hit(buses.drums, toms[0], at(b), 0.25, 0, 0.3);
      }
    } else if (mood === "minimal") {
      if (dropped && e >= 0.55) {
        if (bp === 0) kick(at(b), 0.9);
        if (bp === 2) kick(at(b, 2), 0.7);
        if (bp === 1 || bp === 3) hit(buses.drums, rim, at(b), 0.32, 0.15, 0.25);
        for (let s = 0; s < 4; s++) hit(buses.drums, hats[(b + s) % 3], swingAt(b, s), (s === 2 ? 0.24 : 0.12) * hv(), -0.25);
        if (e >= 0.9 && (bp === 1 || bp === 3)) hit(buses.drums, claps[b % 2], at(b), 0.3, 0.1, 0.4);
        if (e >= 0.9 && bp === 3) hit(buses.drums, claps[0], at(b, 2), 0.18, 0.1, 0.4);
      } else if (bi.phase === "break") {
        for (let s = 0; s < 4; s += 2) hit(buses.drums, shakers[s % 2], at(b, s + 1), 0.08, 0.3);
      }
    } else {
      // driving / uplifting: four on the floor
      if (dropped && e >= 0.55) {
        kick(at(b), bp === 0 ? 1 : 0.93);
        if (e >= 0.7 && (bp === 1 || bp === 3)) {
          if (mood === "uplifting") hit(buses.drums, claps[b % 2], at(b), 0.5, 0, 0.3);
          else {
            hit(buses.drums, snares[b % 2], at(b), 0.42, 0, 0.25);
            hit(buses.drums, claps[b % 2], at(b), 0.3, 0.05, 0.25);
          }
        }
        if (e >= 0.88) {
          hit(buses.drums, openHat, at(b, 2), 0.28 * hv(), 0.2);
          for (const s of [1, 3]) hit(buses.drums, hats[(b + s) % 3], at(b, s), 0.22 * hv(), -0.2);
        } else if (e >= 0.6) {
          hit(buses.drums, hats[b % 3], at(b, 2), 0.34 * hv(), 0.2);
          if (e >= 0.72) hit(buses.drums, hats[(b + 1) % 3], at(b, 3), 0.15 * hv(), -0.2);
        } else {
          for (let s = 0; s < 4; s++) hit(buses.drums, shakers[s % 2], at(b, s), 0.18 * (s % 2 ? 1 : 0.6), 0.25);
        }
        if (mood === "uplifting" && e >= 0.9) for (let s = 0; s < 4; s++) hit(buses.drums, shakers[s % 2], at(b, s), 0.07, -0.35);
      } else if (bi.phase === "break") {
        hit(buses.drums, shakers[b % 2], at(b, 2), 0.1, 0.3);
      }
    }

    // fill on the last beat before a lift: 16th snares / toms rising
    if (bi.fill) {
      for (let s = 0; s < 4; s++) {
        const vel = 0.3 + 0.15 * s;
        if (mood === "cinematic") hit(buses.drums, toms[2 - Math.min(2, s)], at(b, s), 0.45 * vel * 1.6, (s - 1.5) * 0.25, 0.2);
        else hit(buses.drums, snares[s % 2], at(b, s), 0.5 * vel, (s - 1.5) * 0.15, 0.25);
      }
    }
  }

  // drop: crash + sub boom; scene-change accents: crash on lifts into the groove
  const crash = crashVoice(r);
  const crashAt = (pos: number, g: number): void => {
    addStereo(buses.fx, crash, pos, g);
    addStereo(buses.send, crash, pos, g * 0.25);
  };
  crashAt(dropSample, 0.42);
  addPanned(buses.fx, subBoom(1.8), dropSample, 0.3);
  for (let k = 1; k < beats.length; k++) {
    const prev = beats[k - 1];
    const cur = beats[k];
    if (cur.sceneIndex !== prev.sceneIndex && prev.fill && cur.phase === "groove") crashAt(at(cur.beat), 0.26);
  }

  // ------------------------------------------------ chords (pad), bass, arp, keys
  // segments of constant chord
  interface Seg { start: number; end: number; chord: ChordDef; phase: Phase; energy: number }
  const segs: Seg[] = [];
  for (const bi of beats) {
    const lastSeg = segs[segs.length - 1];
    const startS = at(bi.beat);
    if (lastSeg && sameChord(lastSeg.chord, bi.chord) && (lastSeg.phase === "ending") === (bi.phase === "ending")) lastSeg.end = startS + B;
    else segs.push({ start: startS, end: startS + B, chord: bi.chord, phase: bi.phase, energy: bi.energy });
  }

  // pad cutoff automation follows the energy: dark intro, opening build, bright groove, intimate break
  const cutoff = new Float32Array(N);
  {
    let target = 800;
    const sm = Math.exp(-1 / (0.12 * SR));
    let cur = 700;
    for (const bi of beats) {
      const s0 = at(bi.beat);
      for (let i = s0; i < Math.min(N, s0 + B); i++) {
        const u = (i - s0) / B;
        switch (bi.phase) {
          case "intro":
            target = 650 + 900 * ((bi.beat + u) / Math.max(1, plan.buildStartBeat));
            break;
          case "build":
          case "gap": {
            const k = (bi.beat + u - plan.buildStartBeat) / Math.max(1, plan.dropBeat - plan.buildStartBeat);
            target = 1500 * Math.pow(7000 / 1500, k * k);
            break;
          }
          case "break":
            target = 1100;
            break;
          case "ending":
            target = 2600 * Math.exp(-((i - endSample) / SR) * 0.6) + 600;
            break;
          default:
            target = 1600 + bi.energy * 4200;
        }
        cur = target + (cur - target) * sm;
        cutoff[i] = cur;
      }
    }
  }

  const padCenter = 62;
  for (const sg of segs) {
    const notes = voicing(tonic, sg.chord, padCenter);
    const isEnd = sg.phase === "ending";
    const len = sg.end - sg.start;
    const rel = isEnd ? 2.5 : 0.35;
    const n = Math.min(N - sg.start, len + sec(rel));
    if (n <= 0) continue;
    const seg = stereo(n);
    const voices = mood === "minimal" ? 3 : 4;
    const g = 1 / Math.sqrt(voices * notes.length);
    const all = isEnd ? [...notes, notes[0] - 12] : notes;
    for (const m of all) supersaw(seg, 0, n, mtof(m), r, voices, mood === "cinematic" ? 14 : 24, g * (m < notes[0] ? 0.6 : 1));
    const env = adsr(n, sg.phase === "intro" ? 0.35 : isEnd ? 0.01 : 0.03, 0.4, 0.9, rel, len / SR);
    const cut = cutoff.subarray(sg.start, sg.start + n);
    for (const chn of [seg.L, seg.R]) {
      const f1 = new Biquad("lowpass", cut[0], 0.9);
      const f2 = new Biquad("lowpass", cut[0], 0.6);
      f1.process(chn, cut);
      f2.process(chn, cut);
      for (let i = 0; i < n; i++) chn[i] *= env[i];
    }
    // quiet sections (intro, break) are carried by a softer pad, so the grooves can stand above them
    const lvl = sg.phase === "intro" ? 0.3 : sg.phase === "break" ? 0.3 : isEnd ? 0.75 : 0.5;
    addStereo(buses.pad, seg, sg.start, lvl);
    addStereo(buses.send, seg, sg.start, lvl * 0.35);
  }

  // bass
  for (const bi of beats) {
    const b = bi.beat;
    const e = bi.energy;
    const root = bassRoot(tonic, bi.chord);
    const add = (pos: number, midi: number, durS: number, vel: number) => {
      if (gapStart >= 0 && pos >= gapStart && pos < dropSample) return;
      addPanned(buses.bass, bassNote(mood, midi, durS, vel, r), pos, 0.5);
    };
    if (bi.phase === "ending") continue;
    if (bi.phase === "intro") {
      if (bi.sceneType !== "hook" && bi.barPos === 0) add(at(b), root, (B * 2) / SR, 0.55);
      continue;
    }
    if (bi.phase === "break") {
      // the break breathes: one long bass note every two bars
      if (bi.barPos === 0 && mod(Math.floor((b - plan.dropBeat) / 4), 2) === 0) add(at(b), root, (B * 7.5) / SR, 0.45);
      continue;
    }
    if (bi.phase === "build" || bi.phase === "gap") {
      // the build bass pulses and grows, but stays under the drop
      const k = (b - plan.buildStartBeat + 1) / Math.max(1, plan.dropBeat - plan.buildStartBeat);
      const v = 0.3 + 0.3 * k;
      if (mood === "minimal" || mood === "cinematic") add(at(b), root, (B * 0.6) / SR, v * 0.8);
      else {
        add(at(b), root, (B * 0.45) / SR, v);
        add(at(b, 2), root, (B * 0.45) / SR, v);
      }
      continue;
    }
    if (e < 0.45) continue;
    if (mood === "driving") {
      // rolling 8ths with an octave pop on the off-beat at peak energy
      for (const s of [0, 2]) {
        const m = s === 2 && e >= 0.88 && bi.barPos % 2 === 1 ? root + 12 : root;
        add(at(b, s), m, (S16 * 1.7) / SR, s === 0 ? 0.75 : 0.95);
      }
      if (e >= 0.9) add(at(b, 3), root, (S16 * 0.8) / SR, 0.6);
    } else if (mood === "uplifting") {
      add(at(b, 2), root, (S16 * 1.8) / SR, 0.95); // off-beat bass
      if (bi.barPos === 0) add(at(b), root, (S16 * 1.5) / SR, 0.7);
    } else if (mood === "minimal") {
      if (bi.barPos === 0) add(at(b), root, (B * 1.5) / SR, 0.85);
      if (bi.barPos === 2) add(at(b, 2), root + (bi.chord.iv.includes(7) ? 7 : 0), (B * 0.8) / SR, 0.6);
    } else {
      // cinematic ostinato: driving 8ths on the root
      for (const s of [0, 2]) add(at(b, s), root, (S16 * 1.6) / SR, s === 0 ? 0.9 : 0.6);
    }
  }

  // arp
  const arpPatterns = [
    [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 4, 3, 2, 1, 2],
    [0, 2, 1, 3, 2, 4, 3, 2, 0, 2, 1, 3, 4, 3, 2, 1],
    [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 4, 3, 2, 1],
  ];
  const arpPat = arpPatterns[plan.seed % arpPatterns.length];
  for (const bi of beats) {
    const b = bi.beat;
    const e = bi.energy;
    const playing = bi.phase === "groove" || bi.phase === "cadence" || ((bi.phase === "build" || bi.phase === "gap") && b - plan.buildStartBeat >= 0);
    if (!playing) continue;
    if (bi.phase === "groove" && e < 0.6) continue;
    const bright = bi.phase === "build" || bi.phase === "gap" ? 0.25 + 0.5 * ((b - plan.buildStartBeat) / Math.max(1, plan.dropBeat - plan.buildStartBeat)) : clamp(e, 0.3, 1);
    let steps: number[];
    if (mood === "minimal") steps = bi.barPos % 2 === 0 ? [0, 3] : [2];
    else if (mood === "cinematic") steps = [0, 2];
    else if (mood === "uplifting") steps = [0, 1, 2, 3];
    else steps = e >= 0.75 || bi.phase !== "groove" ? [0, 1, 2, 3] : [0, 2];
    for (const s of steps) {
      const pos = swingAt(b, s);
      if (gapStart >= 0 && pos >= gapStart && pos < dropSample) continue;
      const idx = arpPat[(bi.barPos * 4 + s) % 16];
      const m = chordTone(tonic, bi.chord, idx, 64);
      const durS = mood === "minimal" ? (S16 * 2.5) / SR : (S16 * 0.9) / SR;
      const vel = (s === 0 ? 1 : 0.75) * between(r, 0.85, 1);
      const v = pluckNote(m, durS, bright, vel, r);
      const pan = ((idx % 3) - 1) * 0.35;
      addPanned(buses.arp, v, pos, mood === "cinematic" ? 0.7 : 0.62, pan);
    }
  }

  // keys / motif: intro, break and peaks; final chord on the ending
  const motif = makeMotif(r);
  for (const bi of beats) {
    const b = bi.beat;
    const rel = b - plan.dropBeat;
    const phraseBeat = mod(rel, 8);
    const featured = bi.phase === "intro" || bi.phase === "break" || (bi.phase === "groove" && bi.energy >= 0.9);
    if (!featured) continue;
    for (const mn of motif) {
      const beatOfNote = Math.floor(mn.step / 4);
      if (beatOfNote !== phraseBeat) continue;
      const s = mn.step % 4;
      const pos = at(b, s);
      if (gapStart >= 0 && pos >= gapStart && pos < dropSample) continue;
      if (pos >= endSample) continue;
      const m = chordTone(tonic, bi.chord, mn.degree, 72);
      const durS = (mn.len * S16) / SR;
      if (bi.phase === "groove") {
        const v = mood === "uplifting" ? bellNote(m + 12, 0.7, r) : pluckNote(m + 12, durS * 0.8, 0.7, 0.8, r);
        addPanned(buses.keys, v, pos, 0.3, 0.15);
        addPanned(buses.send, v, pos, 0.1, 0.15);
      } else {
        const v = keysNote(m, durS, bi.sceneType === "hook" ? 0.65 : 0.8, r);
        addPanned(buses.keys, v, pos, 0.55, -0.1);
        addPanned(buses.send, v, pos, 0.16, -0.1);
      }
    }
    // keys chords under the intro and break, on each chord change
    if ((bi.phase === "intro" || bi.phase === "break") && (bi.barPos === 0 || b === 0)) {
      for (const m of voicing(tonic, bi.chord, 57)) {
        const v = keysNote(m, (B * 3.5) / SR, 0.45, r);
        addPanned(buses.keys, v, at(b), 0.15, 0.2);
        addPanned(buses.send, v, at(b), 0.1, 0.2);
      }
    }
  }

  // ------------------------------------------------ build riser (tonal), pre-drop swell
  if (plan.dropBeat > 0 && plan.buildStartBeat < plan.dropBeat) {
    const s0 = at(plan.buildStartBeat);
    const n = gapStart - s0 + Math.round(B / 2); // rises through the gap to the drop
    const root = 48 + mod(tonic - 0, 12);
    const fr = sweep(n, mtof(root), mtof(root + 12), 1.6);
    const ris = stereo(n);
    const tmp = new Float32Array(n);
    for (let v = 0; v < 3; v++) {
      tmp.fill(0);
      osc("saw", n, fr.map((f) => f * Math.pow(2, ((v - 1) * 12) / 1200)), { out: tmp, phase: r() });
      for (let i = 0; i < n; i++) {
        ris.L[i] += tmp[i] * (v === 0 ? 0.6 : v === 1 ? 0.4 : 0.2);
        ris.R[i] += tmp[i] * (v === 2 ? 0.6 : v === 1 ? 0.4 : 0.2);
      }
    }
    const cut = sweep(n, 400, 9000, 1.8);
    for (const chn of [ris.L, ris.R]) {
      new Biquad("lowpass", cut[0], 2.5).process(chn, cut);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        chn[i] *= t * t * (1 - Math.pow(Math.max(0, (i - (n - 200)) / 200), 2));
      }
    }
    const rg = mood === "minimal" ? 0.07 : 0.14;
    addStereo(buses.fx, ris, s0, rg);
    addStereo(buses.send, ris, s0, rg * 0.6);
  }

  // ------------------------------------------------ ending: resolved tonic, sub, crash, keys chord
  if (plan.endingBeat < plan.totalBeats) {
    const fin = def.final;
    addPanned(buses.fx, subBoom(2.4), endSample, 0.42);
    crashAt(endSample, 0.32);
    kick(endSample, 0.85);
    const tailS = (N - endSample) / SR;
    addPanned(buses.bass, bassNote(mood, bassRoot(tonic, fin), Math.max(0.5, tailS - 0.4), 0.7, r), endSample, 0.5);
    for (const m of [...voicing(tonic, fin, 60), nearest(mod(tonic, 12), 72)]) {
      const v = keysNote(m, Math.max(0.5, tailS - 0.5), 0.75, r);
      addPanned(buses.keys, v, endSample, 0.2, ((m % 5) - 2) * 0.15);
      addPanned(buses.send, v, endSample, 0.18, 0);
    }
    const top = chordTone(tonic, fin, 3, 79);
    const bell = bellNote(top, 0.6, r);
    addPanned(buses.keys, bell, endSample + Math.round(B / 2), 0.1, 0.25);
    addPanned(buses.send, bell, endSample + Math.round(B / 2), 0.12, 0.25);
  }

  // ------------------------------------------------ the gap: tonal buses fall silent for half a beat before the drop
  if (gapStart >= 0) {
    const fo = sec(0.015);
    const fi = sec(0.003);
    for (const bname of ["bass", "pad", "arp", "keys"] as const) {
      for (const chn of [buses[bname].L, buses[bname].R]) {
        for (let i = gapStart; i < dropSample + fi && i < N; i++) {
          const g = i < gapStart + fo ? 1 - (i - gapStart) / fo : i >= dropSample ? (i - dropSample) / fi : 0;
          chn[i] *= g;
        }
      }
    }
  }

  // ------------------------------------------------ mix the music bus
  const pump = pumpEnvelope(N, kickTimes, def.pump, (B / SR) * 0.75);
  for (const bname of ["bass", "pad", "arp"] as const) {
    const depth = bname === "bass" ? 0.8 : 1;
    const bb = buses[bname];
    for (let i = 0; i < N; i++) {
      const g = 1 - (1 - pump[i]) * depth;
      bb.L[i] *= g;
      bb.R[i] *= g;
    }
  }
  const delayed = pingPong({ L: addBuses(buses.arp.L, buses.keys.L, 0.4), R: addBuses(buses.arp.R, buses.keys.R, 0.4) }, (B * 0.75) / SR, 0.38, 3800);
  const verb = reverb(buses.send, { room: mood === "cinematic" ? 0.9 : 0.82, damp: 0.45, width: 1, predelay: 0.022, lowCut: 250 });

  const mix = stereo(N);
  const LV = { drums: 0.9, bass: 0.62, pad: 0.7, arp: 1.2, keys: 1, fx: 1, delay: 0.3, verb: 0.75 };
  for (let i = 0; i < N; i++) {
    mix.L[i] =
      buses.drums.L[i] * LV.drums + buses.bass.L[i] * LV.bass + buses.pad.L[i] * LV.pad + buses.arp.L[i] * LV.arp +
      buses.keys.L[i] * LV.keys + buses.fx.L[i] * LV.fx + delayed.L[i] * LV.delay + verb.L[i] * LV.verb;
    mix.R[i] =
      buses.drums.R[i] * LV.drums + buses.bass.R[i] * LV.bass + buses.pad.R[i] * LV.pad + buses.arp.R[i] * LV.arp +
      buses.keys.R[i] * LV.keys + buses.fx.R[i] * LV.fx + delayed.R[i] * LV.delay + verb.R[i] * LV.verb;
  }
  // section dynamics: quiet sections sit well under the grooves so the drop lands as a highlight
  applySectionGains(mix, plan);
  // clean the sub-bass rumble and DC, then the closing fade with the picture
  for (const chn of [mix.L, mix.R]) {
    filter(chn, "highpass", 28, 0.7);
    filter(chn, "highshelf", 7000, 0.7, 3.5);
    filter(chn, "lowshelf", 90, 0.7, -1.5);
    const f0 = plan.fadeStartSample;
    for (let i = Math.max(0, f0); i < N; i++) {
      const u = (i - f0) / Math.max(1, N - f0);
      chn[i] *= Math.pow(1 - u, 2.2);
    }
  }
  const kept = opts.keepBuses
    ? { drums: buses.drums, bass: buses.bass, pad: scaled(buses.pad, LV.pad), arp: buses.arp, keys: buses.keys, fx: buses.fx, delay: scaled(delayed, LV.delay), verb: scaled(verb, LV.verb) }
    : undefined;
  return { mix, plan, buses: kept };
}

/** Music-bus gain per section, in dB (the build ramps from intro level up to the drop). */
export const SECTION_GAIN_DB: Record<Phase, number> = {
  intro: -6,
  build: 0, // ramped, see sectionGainDb
  gap: 0,
  groove: 0,
  break: -6,
  cadence: -2,
  ending: -3,
};

/** Target section gain (dB) at a beat. */
export function sectionGainDb(plan: MusicPlan, beat: number): number {
  const bi = plan.beats[Math.max(0, Math.min(plan.beats.length - 1, beat))];
  if (!bi) return 0;
  if (bi.phase === "build" || bi.phase === "gap") return buildGainDb(plan, beat);
  return SECTION_GAIN_DB[bi.phase];
}

/** The build rises linearly (in dB) from the intro level to 0 dB exactly on the drop. */
function buildGainDb(plan: MusicPlan, beatPos: number): number {
  const len = Math.max(1, plan.dropBeat - plan.buildStartBeat);
  const k = Math.min(1, Math.max(0, (beatPos - plan.buildStartBeat) / len));
  return SECTION_GAIN_DB.intro * (1 - k);
}

/**
 * Apply the section gain curve in place. Changes glide over ~60 ms (a one-pole smoother) so
 * nothing clicks; the build ramps continuously, so the drop itself lands at full level.
 */
export function applySectionGains(mix: Stereo, plan: MusicPlan): void {
  const N = mix.L.length;
  const a = Math.exp(-1 / (0.06 * SR));
  let g = Math.pow(10, sectionGainDb(plan, 0) / 20);
  for (let i = 0; i < N; i++) {
    const beatF = i / plan.beatSamples;
    const b = Math.floor(beatF);
    const bi = plan.beats[b];
    const db = bi && (bi.phase === "build" || bi.phase === "gap") ? buildGainDb(plan, beatF) : sectionGainDb(plan, b);
    const target = Math.pow(10, db / 20);
    g = target + (g - target) * a;
    mix.L[i] *= g;
    mix.R[i] *= g;
  }
}

function scaled(st: Stereo, g: number): Stereo {
  return { L: st.L.map((v) => v * g), R: st.R.map((v) => v * g) };
}

function addBuses(a: Float32Array, b: Float32Array, gb: number): Float32Array {
  const o = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) o[i] = a[i] + b[i] * gb;
  return o;
}

