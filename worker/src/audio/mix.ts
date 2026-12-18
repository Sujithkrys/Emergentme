/**
 * Mixing and mastering.
 *
 *   buses     music (ducked ~9 dB under VO slots when a voiceover is given), sfx, vo
 *   master    gentle 1.5:1 glue compression, gain to the loudness target, true-peak limiter (4x oversampled,
 *             5 ms lookahead) with a ceiling below -1 dBTP
 *   meters    ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, absolute + relative gates)
 *             and 4x oversampled true peak, so the engine lands on -14 LUFS before ffmpeg loudnorm confirms it
 */
import type { VoSlot } from "@mintframe/spec";
import { Biquad, SAMPLES_PER_FRAME, SR, dbToGain, gainToDb, stereo, type Stereo } from "./synth.js";

// ---------------------------------------------------------------- loudness (BS.1770-4)

const K1 = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585] };
const K2 = { b: [1.0, -2.0, 1.0], a: [-1.99004745483398, 0.99007225036621] };

function kWeightedSquares(ch: Float32Array): Float64Array {
  const out = new Float64Array(ch.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, z1 = 0, z2 = 0;
  for (let i = 0; i < ch.length; i++) {
    const x = ch[i];
    const y = K1.b[0] * x + K1.b[1] * x1 + K1.b[2] * x2 - K1.a[0] * y1 - K1.a[1] * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const z = K2.b[0] * y + K2.b[1] * u1 + K2.b[2] * u2 - K2.a[0] * z1 - K2.a[1] * z2;
    u2 = u1; u1 = y; z2 = z1; z1 = z;
    out[i] = z * z;
  }
  return out;
}

/** Integrated loudness in LUFS (stereo, both channels weight 1). Returns -Infinity for silence. */
export function integratedLoudness(st: Stereo): number {
  const n = st.L.length;
  const block = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  if (n < block) return -Infinity;
  const sl = kWeightedSquares(st.L);
  const sr = kWeightedSquares(st.R);
  // prefix sums for fast block means
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + sl[i] + sr[i];
  const z: number[] = [];
  for (let s = 0; s + block <= n; s += hop) z.push((pre[s + block] - pre[s]) / block);
  const lk = (ms: number) => -0.691 + 10 * Math.log10(ms);
  const abs = z.filter((m) => lk(m) > -70);
  if (abs.length === 0) return -Infinity;
  const relThresh = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const rel = abs.filter((m) => lk(m) > relThresh);
  if (rel.length === 0) return -Infinity;
  return lk(rel.reduce((a, b) => a + b, 0) / rel.length);
}

// ---------------------------------------------------------------- true peak (4x oversampling)

const TP_TAPS = 12; // per phase, as in BS.1770 annex 2 (48 taps over 4 phases)
const TP_PHASES: Float32Array[] = (() => {
  const phases: Float32Array[] = [];
  for (let p = 1; p < 4; p++) {
    const frac = p / 4;
    const h = new Float32Array(TP_TAPS);
    let sum = 0;
    for (let k = 0; k < TP_TAPS; k++) {
      const t = k - (TP_TAPS / 2 - 1) - frac; // taps at offsets -5..6 relative to sample i, evaluated at i + frac
      const x = -t;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 * (1 + Math.cos((Math.PI * x) / (TP_TAPS / 2 + 0.5))); // Hann over the span
      h[k] = sinc * w;
      sum += h[k];
    }
    for (let k = 0; k < TP_TAPS; k++) h[k] /= sum;
    phases.push(h);
  }
  return phases;
})();

/**
 * Per-sample true-peak magnitude (max over the sample and the 3 interpolated points after it),
 * maxed across channels. Used by the limiter and for metering.
 */
export function truePeakTrace(st: Stereo): Float32Array {
  const n = st.L.length;
  const out = new Float32Array(n);
  const off = TP_TAPS / 2 - 1;
  for (const ch of [st.L, st.R]) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(ch[i]);
      if (m > out[i]) out[i] = m;
      for (let p = 0; p < 3; p++) {
        const h = TP_PHASES[p];
        let acc = 0;
        const base = i - off;
        if (base >= 0 && base + TP_TAPS <= n) {
          for (let k = 0; k < TP_TAPS; k++) acc += ch[base + k] * h[k];
        } else {
          for (let k = 0; k < TP_TAPS; k++) {
            const j = base + k;
            if (j >= 0 && j < n) acc += ch[j] * h[k];
          }
        }
        m = Math.abs(acc);
        if (m > out[i]) out[i] = m;
      }
    }
  }
  return out;
}

/** True peak in dBTP. */
export function truePeakDb(st: Stereo): number {
  const tr = truePeakTrace(st);
  let m = 0;
  for (let i = 0; i < tr.length; i++) if (tr[i] > m) m = tr[i];
  return gainToDb(m);
}

export function samplePeak(st: Stereo): number {
  let m = 0;
  for (const ch of [st.L, st.R]) for (let i = 0; i < ch.length; i++) m = Math.max(m, Math.abs(ch[i]));
  return m;
}

// ---------------------------------------------------------------- dynamics

export interface GlueOpts {
  thresholdDb?: number;
  ratio?: number;
  attack?: number;
  release?: number;
  kneeDb?: number;
}

/** Stereo-linked RMS-detecting bus compressor ("glue"), in place. Returns the max gain reduction in dB. */
export function glueCompress(st: Stereo, o: GlueOpts = {}): number {
  const th = o.thresholdDb ?? -20;
  const ratio = o.ratio ?? 2;
  const knee = o.kneeDb ?? 6;
  const aA = Math.exp(-1 / ((o.attack ?? 0.02) * SR));
  const aR = Math.exp(-1 / ((o.release ?? 0.25) * SR));
  const rmsA = Math.exp(-1 / (0.01 * SR));
  let ms = 0;
  let grDb = 0;
  let maxGr = 0;
  for (let i = 0; i < st.L.length; i++) {
    const p = Math.max(st.L[i] * st.L[i], st.R[i] * st.R[i]);
    ms = rmsA * ms + (1 - rmsA) * p;
    const lvl = 10 * Math.log10(ms + 1e-12) + 3.01; // RMS of a sine reads as its peak level
    const over = lvl - th;
    let target = 0;
    if (over > knee / 2) target = over * (1 - 1 / ratio);
    else if (over > -knee / 2) target = ((over + knee / 2) ** 2 / (2 * knee)) * (1 - 1 / ratio);
    grDb = target > grDb ? aA * grDb + (1 - aA) * target : aR * grDb + (1 - aR) * target;
    if (grDb > maxGr) maxGr = grDb;
    const g = dbToGain(-grDb);
    st.L[i] *= g;
    st.R[i] *= g;
  }
  return maxGr;
}

/**
 * Lookahead true-peak limiter, in place. The gain reaches its minimum exactly at the peak (a linear ramp over
 * the lookahead window) and recovers with an exponential release, so it never overshoots the ceiling.
 */
export function limitTruePeak(
  st: Stereo,
  ceilingDb: number,
  lookahead = 0.005,
  release = 0.06,
  /** Precomputed true-peak trace of `st / tpScale` (the trace scales linearly with a constant gain). */
  tpTrace?: Float32Array,
  tpScale = 1,
): number {
  const n = st.L.length;
  const ceil = dbToGain(ceilingDb);
  const tp = tpTrace ?? truePeakTrace(st);
  const sc = tpTrace ? tpScale : 1;
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = tp[i] * sc;
    need[i] = v > ceil ? ceil / v : 1;
  }
  const LA = Math.max(1, Math.round(lookahead * SR));
  // m[i] = min(need[i .. i + LA])  (sliding window min, deque)
  const m = new Float32Array(n);
  const dq = new Int32Array(n + LA + 1);
  let h = 0, t = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (t > h && need[dq[t - 1]] >= need[i]) t--;
    dq[t++] = i;
    while (dq[h] > i + LA) h++;
    m[i] = need[dq[h]];
  }
  // s[i] = mean(m[i - LA .. i]): every term covers i, so s[i] <= need[i] (m[0] <= need[0..LA] for the padding)
  const s = new Float32Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += m[i];
    if (i - LA - 1 >= 0) acc -= m[i - LA - 1];
    const cnt = Math.min(i + 1, LA + 1);
    s[i] = (acc + (LA + 1 - cnt) * m[0]) / (LA + 1); // before the start, pad with the first window's minimum
  }
  const rel = Math.exp(-1 / (release * SR));
  let g = 1;
  let minG = 1;
  let peak = 0;
  let over1 = 0;
  const g1 = dbToGain(-1);
  for (let i = 0; i < n; i++) {
    const target = s[i];
    g = target < g ? target : target + (g - target) * rel;
    st.L[i] *= g;
    st.R[i] *= g;
    if (g < minG) minG = g;
    if (g < g1) over1++;
    const p = tp[i] * sc * g;
    if (p > peak) peak = p;
  }
  lastLimiter = { peakDb: gainToDb(peak), pctOver1dB: (100 * over1) / Math.max(1, n) };
  return -gainToDb(minG);
}

/** Stats of the last limitTruePeak call: estimated output true peak (dBTP) and % of samples with > 1 dB reduction. */
let lastLimiter = { peakDb: -Infinity, pctOver1dB: 0 };

// ---------------------------------------------------------------- buses

/**
 * Music gain curve that dips by `depthDb` under every VO slot: the dip starts `attack` s before the slot
 * (so the music is already down when the voice starts) and recovers over `release` s after it, with
 * raised-cosine curves.
 */
export function duckEnvelope(n: number, slots: VoSlot[], depthDb = 9, attack = 0.15, release = 0.5): Float32Array {
  const g = new Float32Array(n).fill(1);
  const low = dbToGain(-depthDb);
  const A = Math.round(attack * SR);
  const R = Math.round(release * SR);
  for (const s of slots) {
    const s0 = s.from * SAMPLES_PER_FRAME;
    const s1 = (s.from + s.durationInFrames) * SAMPLES_PER_FRAME;
    for (let i = Math.max(0, s0 - A); i < Math.min(n, s1 + R); i++) {
      let d: number;
      if (i < s0) d = 0.5 - 0.5 * Math.cos((Math.PI * (i - (s0 - A))) / A);
      else if (i <= s1) d = 1;
      else d = 0.5 + 0.5 * Math.cos((Math.PI * (i - s1)) / R);
      const v = 1 - (1 - low) * d;
      if (v < g[i]) g[i] = v;
    }
  }
  return g;
}

export interface BusLevels {
  music: number;
  sfx: number;
  vo: number;
}

/** Default bus gains: effects sit ~4 dB above the music, the voice on top. */
export const DEFAULT_LEVELS: BusLevels = { music: 0.75, sfx: 1.2, vo: 1.6 };

export interface MixInput {
  music: Stereo;
  sfx: Stereo;
  vo?: Stereo | null;
  voSlots: VoSlot[];
  levels?: Partial<BusLevels>;
  duckDb?: number;
}

export function sumBuses(input: MixInput): Stereo {
  const n = input.music.L.length;
  const lv = { ...DEFAULT_LEVELS, ...input.levels };
  const duck = input.vo ? duckEnvelope(n, input.voSlots, input.duckDb ?? 9) : null;
  const out = stereo(n);
  for (let i = 0; i < n; i++) {
    const gm = lv.music * (duck ? duck[i] : 1);
    out.L[i] = input.music.L[i] * gm + input.sfx.L[i] * lv.sfx;
    out.R[i] = input.music.R[i] * gm + input.sfx.R[i] * lv.sfx;
  }
  if (input.vo) {
    const m = Math.min(n, input.vo.L.length);
    for (let i = 0; i < m; i++) {
      out.L[i] += input.vo.L[i] * lv.vo;
      out.R[i] += input.vo.R[i] * lv.vo;
    }
  }
  return out;
}

// ---------------------------------------------------------------- master

export interface MasterOpts {
  targetLufs?: number;
  /** Internal limiter ceiling; a little under -1 dBTP so resampling in later steps keeps the -1 dBTP promise. */
  ceilingDb?: number;
}

export interface MasterResult {
  out: Stereo;
  lufs: number;
  truePeakDb: number;
  glueGrDb: number;
  limiterGrDb: number;
  /** Share of the film (%) where the limiter reduces more than 1 dB. */
  limiterPctOver1dB: number;
  gainDb: number;
}

const copy = (st: Stereo): Stereo => ({ L: new Float32Array(st.L), R: new Float32Array(st.R) });

export function master(input: Stereo, opts: MasterOpts = {}): MasterResult {
  const target = opts.targetLufs ?? -14;
  const ceiling = opts.ceilingDb ?? -1.5;
  const pre = copy(input);
  // remove DC and sub-sonic energy before anything measures or limits it
  for (const ch of [pre.L, pre.R]) {
    const hp = new Biquad("highpass", 20, 0.707);
    for (let i = 0; i < ch.length; i++) ch[i] = hp.tick(ch[i]);
  }
  const l0 = integratedLoudness(pre);
  if (!Number.isFinite(l0)) return { out: pre, lufs: l0, truePeakDb: -Infinity, glueGrDb: 0, limiterGrDb: 0, limiterPctOver1dB: 0, gainDb: 0 };
  // into the glue compressor at a known level
  const g0 = dbToGain(-20 - l0);
  for (const ch of [pre.L, pre.R]) for (let i = 0; i < ch.length; i++) ch[i] *= g0;
  // gentle glue (1.5:1 above -12 dB): enough to bind the mix, not enough to flatten the section dynamics
  const glueGrDb = glueCompress(pre, { thresholdDb: -12, ratio: 1.5, attack: 0.025, release: 0.3, kneeDb: 8 });
  // gain to target, limit, re-measure; the limiter costs a little loudness, so iterate
  let gainDb = target - integratedLoudness(pre);
  const tpPre = truePeakTrace(pre);
  let out = pre;
  let lufs = -Infinity;
  let limiterGrDb = 0;
  for (let it = 0; it < 5; it++) {
    out = copy(pre);
    const g = dbToGain(gainDb);
    for (const ch of [out.L, out.R]) for (let i = 0; i < ch.length; i++) ch[i] *= g;
    limiterGrDb = limitTruePeak(out, ceiling, 0.005, 0.06, tpPre, g);
    lufs = integratedLoudness(out);
    const err = target - lufs;
    if (Math.abs(err) < 0.03) break;
    gainDb += err;
  }
  // true peak estimated from the trace and the applied gain (ffmpeg measures the written file exactly)
  return { out, lufs, truePeakDb: lastLimiter.peakDb, glueGrDb, limiterGrDb, limiterPctOver1dB: lastLimiter.pctOver1dB, gainDb: gainDb + gainToDb(g0) };
}

/** DC offset per channel (mean). */
export function dcOffset(st: Stereo): { L: number; R: number } {
  let l = 0, r = 0;
  for (let i = 0; i < st.L.length; i++) {
    l += st.L[i];
    r += st.R[i];
  }
  return { L: l / st.L.length, R: r / st.R.length };
}
