/**
 * Analysis helpers for verification and tests: spectral-flux onset detection, envelope peaks, and the
 * event-to-onset alignment check used to prove the SFX bus lands on the picture.
 */
import type { Timeline } from "@mintframe/spec";
import { SAMPLES_PER_FRAME, SR, type Stereo } from "./synth.js";

function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br;
        im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br;
        im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

export interface OnsetOpts {
  frame?: number;
  hop?: number;
  /** Peak must exceed the local mean by this factor. */
  sensitivity?: number;
  /** Ignore onsets whose flux is below this fraction of the 99th-percentile flux. */
  floor?: number;
}

/**
 * Onset times (in samples) by half-wave-rectified spectral flux of the log magnitude spectrum, with
 * adaptive-threshold peak picking. Each onset is refined to the sample where the short-term energy rises
 * fastest near the flux peak.
 */
export function detectOnsets(st: Stereo, opts: OnsetOpts = {}): number[] {
  // Pad one analysis window of silence in front, so an onset on the very first sample (a sound on
  // a scene's frame 0 at the start of the film) is seen like any other.
  const pad = opts.frame ?? 512;
  const L = new Float32Array(st.L.length + pad);
  const R = new Float32Array(st.R.length + pad);
  L.set(st.L, pad);
  R.set(st.R, pad);
  return detectOnsetsRaw({ L, R }, opts).map((s) => Math.max(0, s - pad));
}

function detectOnsetsRaw(st: Stereo, opts: OnsetOpts): number[] {
  const N = opts.frame ?? 512;
  const H = opts.hop ?? 64;
  const n = st.L.length;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = st.L[i] + st.R[i];
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const frames = Math.max(0, Math.floor((n - N) / H) + 1);
  const flux = new Float64Array(frames);
  let prev = new Float64Array(N / 2);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let f = 0; f < frames; f++) {
    const o = f * H;
    for (let i = 0; i < N; i++) {
      re[i] = x[o + i] * win[i];
      im[i] = 0;
    }
    fftInPlace(re, im);
    const mag = new Float64Array(N / 2);
    let fl = 0;
    for (let k = 1; k < N / 2; k++) {
      mag[k] = Math.log1p(1000 * Math.hypot(re[k], im[k]));
      const d = mag[k] - prev[k];
      if (d > 0) fl += d;
    }
    flux[f] = fl;
    prev = mag;
  }
  const sorted = Array.from(flux).sort((a, b) => a - b);
  const p99 = sorted[Math.floor(sorted.length * 0.99)] ?? 0;
  const floor = (opts.floor ?? 0.04) * p99;
  const sens = opts.sensitivity ?? 1.5;
  const W = Math.round(0.05 * SR / H); // +/-50 ms local mean
  const L = Math.round(0.012 * SR / H); // local max over +/-12 ms
  const out: number[] = [];
  for (let f = 1; f < frames - 1; f++) {
    const v = flux[f];
    if (v < floor) continue;
    let isMax = true;
    for (let k = Math.max(0, f - L); k <= Math.min(frames - 1, f + L); k++) {
      if (flux[k] > v || (flux[k] === v && k < f)) {
        isMax = false;
        break;
      }
    }
    if (!isMax) continue;
    let mean = 0, c = 0;
    for (let k = Math.max(0, f - W); k <= Math.min(frames - 1, f + W); k++) {
      mean += flux[k];
      c++;
    }
    if (v < sens * (mean / c)) continue;
    // refine: steepest short-term energy rise within the analysis window
    const o = f * H;
    const a = Math.max(1, o - H);
    const b = Math.min(n - 1, o + N);
    const sw = 32;
    let best = o + N / 2;
    let bestRise = -Infinity;
    let e0 = 0;
    for (let i = a; i < a + sw && i < n; i++) e0 += x[i] * x[i];
    let prevE = e0;
    for (let i = a + sw; i < b; i += 8) {
      let e = 0;
      for (let j = i; j < i + sw && j < n; j++) e += x[j] * x[j];
      const rise = e - prevE;
      if (rise > bestRise) {
        bestRise = rise;
        best = i;
      }
      prevE = e;
    }
    out.push(best);
  }
  return out;
}

/**
 * Sample index of the maximum of the RMS envelope within [from, to). The window (default 20 ms) is long
 * enough that noise swells (whoosh, riser) give a stable peak rather than a random noise spike.
 */
export function envelopePeak(st: Stereo, from: number, to: number, windowSec = 0.02): number {
  const w = Math.round(windowSec * SR);
  let acc = 0;
  let best = from;
  let bestV = -1;
  const a = Math.max(0, from);
  const b = Math.min(st.L.length, to);
  for (let i = a; i < b; i++) {
    acc += st.L[i] * st.L[i] + st.R[i] * st.R[i];
    if (i - w >= a) acc -= st.L[i - w] * st.L[i - w] + st.R[i - w] * st.R[i - w];
    if (acc > bestV) {
      bestV = acc;
      best = i - Math.floor(w / 2);
    }
  }
  return best;
}

export interface AlignmentReport {
  clusters: number;
  matched: number;
  /** Per cluster: expected sample, nearest onset, error in ms. */
  details: { frame: number; kinds: string[]; errorMs: number | null }[];
  maxAbsErrorMs: number;
  meanAbsErrorMs: number;
  /** Onsets that match no event (within one frame). */
  unexpectedOnsets: number;
}

/**
 * Group onset-type events (same or adjacent frame = one cluster) and match each cluster to the nearest
 * detected onset. A cluster passes when |error| <= toleranceFrames video frames.
 */
export function checkAlignment(
  onsets: number[],
  events: Timeline["events"],
  kinds: ReadonlySet<string>,
  toleranceFrames = 1,
): AlignmentReport {
  const evs = events.filter((e) => kinds.has(e.kind)).sort((a, b) => a.frame - b.frame);
  const clusters: { frame: number; kinds: string[] }[] = [];
  for (const e of evs) {
    const last = clusters[clusters.length - 1];
    if (last && e.frame - last.frame <= 1) {
      if (!last.kinds.includes(e.kind)) last.kinds.push(e.kind);
    } else clusters.push({ frame: e.frame, kinds: [e.kind] });
  }
  const tol = toleranceFrames * SAMPLES_PER_FRAME;
  const details = clusters.map((c) => {
    const s = c.frame * SAMPLES_PER_FRAME;
    let best: number | null = null;
    for (const o of onsets) if (best === null || Math.abs(o - s) < Math.abs(best - s)) best = o;
    const err = best === null ? null : best - s;
    return { frame: c.frame, kinds: c.kinds, errorMs: err === null || Math.abs(err) > tol * 3 ? null : (err / SR) * 1000 };
  });
  const errs = details.map((d) => d.errorMs).filter((e): e is number => e !== null);
  const matched = errs.filter((e) => Math.abs(e) <= (tol / SR) * 1000).length;
  const unexpected = onsets.filter((o) => !clusters.some((c) => Math.abs(o - c.frame * SAMPLES_PER_FRAME) <= tol)).length;
  return {
    clusters: clusters.length,
    matched,
    details,
    maxAbsErrorMs: errs.length ? Math.max(...errs.map(Math.abs)) : Infinity,
    meanAbsErrorMs: errs.length ? errs.reduce((a, b) => a + Math.abs(b), 0) / errs.length : Infinity,
    unexpectedOnsets: unexpected,
  };
}

/** RMS in dBFS of [from, to) seconds. */
export function rmsDb(st: Stereo, from: number, to: number): number {
  const a = Math.max(0, Math.round(from * SR));
  const b = Math.min(st.L.length, Math.round(to * SR));
  let s = 0;
  for (let i = a; i < b; i++) s += st.L[i] * st.L[i] + st.R[i] * st.R[i];
  return 10 * Math.log10(s / Math.max(1, 2 * (b - a)) + 1e-20);
}
