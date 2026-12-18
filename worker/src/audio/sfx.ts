/**
 * Sound effects: one designed synth voice per timeline EventKind, placed from timeline.events.
 *
 * Every voice reports its `align` sample: the attack onset for transient voices (clicks, pops, hits) and the
 * envelope peak for swells (whoosh, riser). Placement puts `align` exactly on the event frame
 * (frame * 1600 samples), so the transient lands on the frame the picture changes.
 * `strength` (0..1) scales the level; a seeded per-event random adds small pitch, level, pan and tone
 * variation so repeated clicks and keystrokes are never identical, while re-renders stay bit-identical.
 */
import type { EventKind, Timeline } from "@mintframe/spec";
import {
  SAMPLES_PER_FRAME,
  SR,
  addStereo,
  between,
  dbToGain,
  dcBlock,
  filter,
  filter4,
  glide,
  hash,
  mtof,
  osc,
  perc,
  pink,
  reverb,
  rng,
  saturate,
  sec,
  stereo,
  sweep,
  white,
  type Stereo,
} from "./synth.js";

export interface Voice {
  buf: Stereo;
  /** Sample inside `buf` that must land on the event frame. */
  align: number;
  /** How the alignment point is defined, for verification. */
  alignKind: "onset" | "peak";
}

export interface SfxContext {
  /** Tonic pitch class of the score, so tonal effects sit in key. */
  tonic: number;
  mode: "minor" | "major";
}

export interface Placement {
  kind: EventKind;
  frame: number;
  /** Sample the voice's align point lands on (= frame * 1600). */
  sample: number;
  strength: number;
  alignKind: "onset" | "peak";
  /** First and last sample the voice occupies on the bus. */
  start: number;
  end: number;
}

/** Base level per kind before strength scaling. */
export const SFX_LEVEL: Record<EventKind, number> = {
  cut: 0.2,
  whoosh: 0.45,
  reveal: 0.24,
  pop: 0.34,
  type: 0.32,
  click: 0.47,
  tick: 0.27,
  check: 0.33,
  count: 0.42,
  "count-end": 0.45,
  riser: 0.45,
  drop: 0.62,
  hit: 0.5,
  outro: 0.42,
};

/** Reverb send per kind. */
const SEND: Record<EventKind, number> = {
  cut: 0.05,
  whoosh: 0.2,
  reveal: 0.45,
  pop: 0.15,
  type: 0.02,
  click: 0.08,
  tick: 0.12,
  check: 0.35,
  count: 0.1,
  "count-end": 0.45,
  riser: 0.25,
  drop: 0.1,
  hit: 0.4,
  outro: 0.55,
};

const mono = (buf: Float32Array, pan = 0): Stereo => {
  const gl = Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
  const gr = Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
  const out = stereo(buf.length);
  for (let i = 0; i < buf.length; i++) {
    out.L[i] = buf[i] * gl;
    out.R[i] = buf[i] * gr;
  }
  return out;
};

/** Small pre-roll so an attack ramp never starts before sample 0 of the voice. */
const PRE = 0;

function tone(n: number, f: number | Float32Array, attack: number, decay: number, wave: "sine" | "tri" = "sine", phase = 0): Float32Array {
  const out = osc(wave, n, f, { phase });
  const env = perc(n, attack, decay);
  for (let i = 0; i < n; i++) out[i] *= env[i];
  return out;
}

function noiseBurst(n: number, r: () => number, attack: number, decay: number): Float32Array {
  const out = white(n, r);
  const env = perc(n, attack, decay);
  for (let i = 0; i < n; i++) out[i] *= env[i];
  return out;
}

function fmBell(n: number, f: number, ratio: number, index: number, decay: number, r: () => number): Float32Array {
  const out = new Float32Array(n);
  let pc = r(), pm = r();
  let idx = index;
  const k = Math.exp(-1 / (decay * 0.4 * SR));
  for (let i = 0; i < n; i++) {
    out[i] = Math.sin(2 * Math.PI * pc + Math.sin(2 * Math.PI * pm) * idx);
    pc += f / SR;
    pm += (f * ratio) / SR;
    idx *= k;
    if (pc > 1) pc -= 1;
    if (pm > 1) pm -= 1;
  }
  const env = perc(n, 0.0015, decay);
  for (let i = 0; i < n; i++) out[i] *= env[i];
  return Number.isInteger(ratio) ? dcBlock(out, 0.999) : out; // integer ratios put a sideband at 0 Hz
}

const add = (dst: Float32Array, src: Float32Array, g = 1, offset = 0): void => {
  for (let i = 0; i < src.length && i + offset < dst.length; i++) dst[i + offset] += src[i] * g;
};

/** Pitch (Hz) of a chord tone of the score's tonic triad, in the given octave. */
function keyHz(ctx: SfxContext, degree: number, octave: number): number {
  const third = ctx.mode === "minor" ? 3 : 4;
  const tones = [0, third, 7, 12, 12 + third, 19];
  return mtof(12 * (octave + 1) + ctx.tonic + tones[degree % tones.length]);
}

/**
 * Render one voice. `r` drives the per-event variation (pitch +/- ~3 %, tone, pan).
 */
export function sfxVoice(kind: EventKind, strength: number, r: () => number, ctx: SfxContext): Voice {
  const pv = between(r, 0.97, 1.03); // pitch variation
  const pan = between(r, -0.25, 0.25);
  switch (kind) {
    case "cut": {
      // soft low thump with a little air: marks the cut without drawing attention
      const n = sec(0.12);
      const out = tone(n, glide(n, 120 * pv, 62, 0.02), 0.0008, 0.09);
      const air = noiseBurst(sec(0.03), r, 0.0005, 0.025);
      filter(air, "highpass", 2800);
      add(out, air, 0.25);
      return { buf: mono(saturate(out, 1.3), pan * 0.5), align: PRE, alignKind: "onset" };
    }
    case "whoosh": {
      // band-passed noise swelling to a peak and falling away, panned across
      const rise = 0.3 + 0.08 * strength;
      const fall = 0.22;
      const n = sec(rise + fall);
      const peakAt = sec(rise);
      const src = pink(n, r);
      add(src, white(n, r), 0.35);
      const fc = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        fc[i] = i < peakAt ? 350 * Math.pow((3600 * pv) / 350, Math.pow(i / peakAt, 1.5)) : 3600 * pv * Math.exp(-((i - peakAt) / SR) * 3);
      }
      filter(src, "bandpass", fc, 1.4);
      const env = new Float32Array(n);
      for (let i = 0; i < n; i++) env[i] = i < peakAt ? Math.pow(i / peakAt, 3.2) : Math.exp(-((i - peakAt) / SR) / 0.04);
      const out = stereo(n);
      const dir = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const p = dir * (-0.7 + 1.4 * (i / n));
        const v = src[i] * env[i] * 3.2;
        out.L[i] = v * Math.cos(((p + 1) * Math.PI) / 4) * Math.SQRT2;
        out.R[i] = v * Math.sin(((p + 1) * Math.PI) / 4) * Math.SQRT2;
      }
      return { buf: out, align: peakAt, alignKind: "peak" };
    }
    case "reveal": {
      // in-key glassy chime (root + fifth an octave apart) over a soft low bloom
      const n = sec(0.9);
      const out = fmBell(n, keyHz(ctx, 0, 6) * pv, 2.0, 1.6, 0.7, r);
      add(out, fmBell(n, keyHz(ctx, 2, 6) * pv, 3.0, 1.0, 0.5, r), 0.5);
      add(out, tone(n, 165 * pv, 0.002, 0.25), 0.35);
      const tick = noiseBurst(sec(0.01), r, 0.0003, 0.006);
      filter(tick, "highpass", 5000);
      add(out, tick, 0.3);
      return { buf: mono(out, pan), align: PRE, alignKind: "onset" };
    }
    case "pop": {
      // bubble pop: fast downward sine chirp with a tiny click
      const n = sec(0.1);
      const out = tone(n, glide(n, 820 * pv, 240 * pv, 0.012), 0.0006, 0.07);
      add(out, tone(n, glide(n, 1640 * pv, 480 * pv, 0.01), 0.0006, 0.03, "tri"), 0.2);
      const c = noiseBurst(sec(0.004), r, 0.0002, 0.003);
      filter(c, "highpass", 4000);
      add(out, c, 0.35);
      return { buf: mono(out, pan), align: PRE, alignKind: "onset" };
    }
    case "type": {
      // keystroke: plastic click (resonant band) + low thock, every key a little different
      const n = sec(0.05);
      const nz = noiseBurst(n, r, 0.0002, 0.012);
      filter(nz, "highpass", 1800);
      filter(nz, "peak", between(r, 2600, 3900), 4, 9);
      const out = new Float32Array(n);
      add(out, nz, 0.6);
      add(out, tone(n, between(r, 220, 300), 0.0004, 0.02), 0.45);
      return { buf: mono(out, between(r, -0.35, 0.35)), align: PRE, alignKind: "onset" };
    }
    case "click": {
      // mouse/button press: crisp transient + short body
      const n = sec(0.08);
      const t = noiseBurst(sec(0.006), r, 0.0002, 0.004);
      filter(t, "bandpass", 4800 * pv, 1.2);
      const out = new Float32Array(n);
      add(out, t, 1.4);
      add(out, tone(n, glide(n, 1250 * pv, 900 * pv, 0.01), 0.0004, 0.03), 0.5);
      add(out, tone(n, 190 * pv, 0.0006, 0.04), 0.45);
      return { buf: mono(out, pan * 0.6), align: PRE, alignKind: "onset" };
    }
    case "tick": {
      const n = sec(0.05);
      const out = tone(n, 2900 * pv, 0.0004, 0.028);
      const nz = noiseBurst(sec(0.006), r, 0.0002, 0.004);
      filter(nz, "highpass", 6000);
      add(out, nz, 0.5);
      return { buf: mono(out, pan), align: PRE, alignKind: "onset" };
    }
    case "check": {
      // two-note "done" ding, rising with the step strength
      const n = sec(0.6);
      const step = Math.round(clamp01(strength) * 4);
      const f1 = keyHz(ctx, 0, 5) * Math.pow(2, step / 12);
      const out = fmBell(n, f1, 2, 1.2, 0.35, r);
      const n2 = fmBell(n - sec(0.07), f1 * 1.5, 2, 1.0, 0.4, r);
      add(out, n2, 0.8, sec(0.07));
      const c = noiseBurst(sec(0.004), r, 0.0002, 0.003);
      filter(c, "highpass", 3500);
      add(out, c, 0.25);
      return { buf: mono(out, pan), align: PRE, alignKind: "onset" };
    }
    case "count": {
      const n = sec(0.05);
      const f = (900 + 1500 * clamp01(strength)) * pv;
      const out = tone(n, f, 0.0004, 0.025, "tri");
      return { buf: mono(out, pan * 0.5), align: PRE, alignKind: "onset" };
    }
    case "count-end": {
      // the counter lands: bright in-key triad + soft impact
      const n = sec(1.1);
      const out = new Float32Array(n);
      for (const [d, g] of [[0, 1], [1, 0.7], [2, 0.7], [3, 0.45]] as const) add(out, fmBell(n, keyHz(ctx, d, 6) * pv, 2, 1.2, 0.9, r), g * 0.5);
      add(out, tone(n, glide(n, 140, 58, 0.04), 0.001, 0.3), 0.7);
      const c = noiseBurst(sec(0.01), r, 0.0002, 0.006);
      filter(c, "highpass", 3000);
      add(out, c, 0.4);
      return { buf: mono(saturate(out, 1.2), 0), align: PRE, alignKind: "onset" };
    }
    case "riser": {
      // noise riser + rising tone, peaking exactly on the event, then cut off for the drop
      const len = 1.8;
      const n = sec(len);
      const src = white(n, r);
      add(src, pink(n, r), 0.6);
      filter(src, "bandpass", sweep(n, 300, 7000, 2.2), 1.8);
      add(src, osc("saw", n, sweep(n, 180 * pv, 1400 * pv, 2.4)), 0.1);
      filter(src, "highpass", 150);
      const fadeOut = sec(0.006);
      const out = stereo(n);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        let env = Math.pow(t, 2.4);
        const acc = sec(0.09); // a final surge so the peak sits on the cut, not on a plateau before it
        if (i > n - acc) env *= 1 + 0.8 * Math.pow((i - (n - acc)) / acc, 2);
        if (i > n - fadeOut) env *= (n - i) / fadeOut;
        const w = 0.5 + 0.4 * t; // widens as it rises
        out.L[i] = src[i] * env * (1 + w * 0.2);
        out.R[i] = src[i] * env * (1 - w * 0.2);
      }
      return { buf: out, align: n - fadeOut, alignKind: "peak" };
    }
    case "drop": {
      // sub drop: long falling sine with a thump
      const n = sec(1.8);
      const out = tone(n, glide(n, 95, 28, 0.32), 0.001, 1.6);
      const th = noiseBurst(sec(0.04), r, 0.0003, 0.03);
      filter(th, "lowpass", 400);
      add(out, th, 0.8);
      return { buf: mono(saturate(out, 2), 0), align: PRE, alignKind: "onset" };
    }
    case "hit": {
      // cinematic impact: low punch + noise crack + metallic ring
      const n = sec(1.2);
      const out = tone(n, glide(n, 110 * pv, 42, 0.05), 0.0008, 0.55);
      const crack = noiseBurst(sec(0.2), r, 0.0003, 0.15);
      filter(crack, "lowpass", 3500);
      add(out, crack, 0.7);
      const ring = fmBell(n, 196 * pv, 1.41, 2.5, 0.8, r);
      filter(ring, "highpass", 300);
      add(out, ring, 0.18);
      return { buf: mono(saturate(out, 1.8), 0), align: PRE, alignKind: "onset" };
    }
    case "outro": {
      // closing sting: warm boom + an in-key shimmer chord that blooms into the reverb
      const n = sec(2.2);
      const out = tone(n, glide(n, 85, 45, 0.08), 0.001, 1.1);
      for (const [d, g] of [[0, 0.6], [2, 0.45], [3, 0.4], [4, 0.3]] as const) add(out, fmBell(n, keyHz(ctx, d, 5) * pv, 1.0, 0.8, 1.9, r), g * 0.4);
      const air = noiseBurst(sec(0.6), r, 0.001, 0.5);
      filter4(air, "highpass", 6000);
      add(out, air, 0.12);
      return { buf: mono(saturate(out, 1.4), 0), align: PRE, alignKind: "onset" };
    }
  }
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Level for an event: base x strength curve x +/-1 dB variation. */
export function sfxGain(kind: EventKind, strength: number, r: () => number): number {
  return SFX_LEVEL[kind] * (0.3 + 0.7 * clamp01(strength)) * dbToGain(between(r, -1, 1));
}

export interface SfxResult {
  bus: Stereo;
  placements: Placement[];
}

export interface SfxOptions {
  /** Only render these kinds (verification). */
  kinds?: EventKind[];
  /** Skip the effects reverb (verification of dry onsets). */
  dry?: boolean;
}

/** Render every timeline event onto a stereo SFX bus the length of the film. */
export function renderSfx(timeline: Timeline, seed: number, ctx: SfxContext, opts: SfxOptions = {}): SfxResult {
  const N = timeline.totalFrames * SAMPLES_PER_FRAME;
  const bus = stereo(N);
  const send = stereo(N);
  const placements: Placement[] = [];
  timeline.events.forEach((e, idx) => {
    if (opts.kinds && !opts.kinds.includes(e.kind)) return;
    const r = rng(hash(`${seed}|${e.kind}|${e.frame}|${idx}`));
    const v = sfxVoice(e.kind, e.strength, r, ctx);
    const g = sfxGain(e.kind, e.strength, r);
    const sample = e.frame * SAMPLES_PER_FRAME;
    const offset = sample - v.align;
    addStereo(bus, v.buf, offset, g);
    if (!opts.dry && SEND[e.kind] > 0) addStereo(send, v.buf, offset, g * SEND[e.kind]);
    placements.push({
      kind: e.kind,
      frame: e.frame,
      sample,
      strength: e.strength,
      alignKind: v.alignKind,
      start: Math.max(0, offset),
      end: Math.min(N, offset + v.buf.L.length),
    });
  });
  if (!opts.dry) {
    const wet = reverb(send, { room: 0.62, damp: 0.5, width: 0.9, predelay: 0.012, lowCut: 300 });
    addStereo(bus, wet, 0, 2.2);
  }
  return { bus, placements };
}
