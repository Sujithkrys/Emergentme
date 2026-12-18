/**
 * Pure TypeScript DSP building blocks for the sound engine. Everything renders into Float32Arrays at 48 kHz.
 * No samples, no files: every sound in the soundtrack is built from these functions.
 *
 *   oscillators  band-limited (polyBLEP / polyBLAMP) saw, square, triangle, plus sine and supersaw
 *   noise        seeded white and pink noise
 *   envelopes    ADSR, attack/decay, breakpoint ramps
 *   filters      one-pole LP/HP, RBJ biquads (LP, HP, BP, peak, shelves) with per-sample cutoff sweeps, DC blocker
 *   colour       tanh saturation, soft clip
 *   space        equal-power pan, mid/side widening, Haas, Freeverb-style reverb, ping-pong delay
 *   dynamics     sidechain-style pump envelopes
 */

export const SR = 48000;
/** Samples per video frame at 30 fps (48000 / 30). */
export const SAMPLES_PER_FRAME = 1600;

export interface Stereo {
  L: Float32Array;
  R: Float32Array;
}

export function stereo(n: number): Stereo {
  return { L: new Float32Array(n), R: new Float32Array(n) };
}

export const sec = (s: number): number => Math.round(s * SR);
export const mtof = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => 20 * Math.log10(Math.max(1e-12, g));
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

// ---------------------------------------------------------------- deterministic randomness

/** FNV-1a 32-bit. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, deterministic PRNG in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform in [lo, hi). */
export const between = (r: () => number, lo: number, hi: number): number => lo + (hi - lo) * r();

// ---------------------------------------------------------------- oscillators

export type Wave = "sine" | "saw" | "square" | "tri";

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

function polyBlamp(t: number, dt: number): number {
  if (t < dt) {
    t = t / dt - 1;
    return (-1 / 3) * t * t * t;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt + 1;
    return (1 / 3) * t * t * t;
  }
  return 0;
}

export interface OscOpts {
  /** Start phase 0..1. */
  phase?: number;
  /** Pulse width for square, 0..1. */
  pw?: number;
  /** Add into this buffer instead of allocating. */
  out?: Float32Array;
  /** Write offset into `out`. */
  offset?: number;
  gain?: number;
}

/**
 * Render n samples of a band-limited oscillator. `freq` is a constant in Hz or a per-sample Float32Array.
 * When `out` is given the signal is added into it (at `offset`), otherwise a new buffer is returned.
 */
export function osc(wave: Wave, n: number, freq: number | Float32Array, opts: OscOpts = {}): Float32Array {
  const out = opts.out ?? new Float32Array(n);
  const off = opts.offset ?? 0;
  const g = opts.gain ?? 1;
  const pw = opts.pw ?? 0.5;
  const ph0 = opts.phase ?? 0;
  const end = Math.min(n, out.length - off);
  const fa: Float32Array | null = typeof freq === "number" ? null : freq;
  const fc = typeof freq === "number" ? freq : 0;
  switch (wave) {
    case "sine":
      oscSine(out, off, end, fa, fc, ph0, g);
      break;
    case "saw":
      oscSaw(out, off, end, fa, fc, ph0, g);
      break;
    case "square":
      oscSquare(out, off, end, fa, fc, ph0, g, pw);
      break;
    case "tri":
      oscTri(out, off, end, fa, fc, ph0, g);
      break;
  }
  return out;
}

const TWO_PI = 2 * Math.PI;

function oscSine(out: Float32Array, off: number, end: number, fa: Float32Array | null, fc: number, ph: number, g: number): void {
  if (fa === null) {
    const dt = fc / SR;
    for (let i = 0; i < end; i++) {
      out[off + i] += Math.sin(TWO_PI * ph) * g;
      ph += dt;
      if (ph >= 1) ph -= 1;
    }
    return;
  }
  for (let i = 0; i < end; i++) {
    out[off + i] += Math.sin(TWO_PI * ph) * g;
    ph += fa[i] / SR;
    if (ph >= 1) ph -= Math.floor(ph);
  }
}

function sawConst(out: Float32Array, off: number, end: number, dt: number, ph: number, g: number): void {
  for (let i = 0; i < end; i++) {
    let v = 2 * ph - 1;
    if (ph < dt) {
      const t = ph / dt;
      v -= t + t - t * t - 1;
    } else if (ph > 1 - dt) {
      const t = (ph - 1) / dt;
      v -= t * t + t + t + 1;
    }
    out[off + i] += v * g;
    ph += dt;
    if (ph >= 1) ph -= 1;
  }
}

function oscSaw(out: Float32Array, off: number, end: number, fa: Float32Array | null, fc: number, ph: number, g: number): void {
  if (fa === null) {
    sawConst(out, off, end, Math.min(0.49, fc / SR), ph, g);
    return;
  }
  for (let i = 0; i < end; i++) {
    const dt = Math.min(0.49, fa[i] / SR);
    let v = 2 * ph - 1;
    if (ph < dt) {
      const t = ph / dt;
      v -= t + t - t * t - 1;
    } else if (ph > 1 - dt) {
      const t = (ph - 1) / dt;
      v -= t * t + t + t + 1;
    }
    out[off + i] += v * g;
    ph += dt;
    if (ph >= 1) ph -= Math.floor(ph);
  }
}

function oscSquare(out: Float32Array, off: number, end: number, fa: Float32Array | null, fc: number, ph: number, g: number, pw: number): void {
  for (let i = 0; i < end; i++) {
    const f = fa === null ? fc : fa[i];
    const dt = Math.min(0.49, f / SR);
    let v = ph < pw ? 1 : -1;
    v += polyBlep(ph, dt);
    let t2 = ph - pw;
    if (t2 < 0) t2 += 1;
    v -= polyBlep(t2, dt);
    out[off + i] += v * g;
    ph += f / SR;
    if (ph >= 1) ph -= Math.floor(ph);
  }
}

function oscTri(out: Float32Array, off: number, end: number, fa: Float32Array | null, fc: number, ph: number, g: number): void {
  for (let i = 0; i < end; i++) {
    const f = fa === null ? fc : fa[i];
    const dt = Math.min(0.49, f / SR);
    // naive triangle (+1 at phase 0, -1 at 0.5) with polyBLAMP corner correction
    let v = 4 * Math.abs(ph - 0.5) - 1;
    let t2 = ph + 0.5;
    if (t2 >= 1) t2 -= 1;
    v += 4 * dt * (polyBlamp(ph, dt) - polyBlamp(t2, dt));
    out[off + i] += v * g;
    ph += f / SR;
    if (ph >= 1) ph -= Math.floor(ph);
  }
}

/**
 * Supersaw: `voices` detuned band-limited saws spread across the stereo field (added into `out`).
 * `detune` is the total spread in cents.
 */
export function supersaw(
  out: Stereo,
  offset: number,
  n: number,
  freq: number,
  r: () => number,
  voices = 5,
  detune = 22,
  gain = 1,
): void {
  const tmp = new Float32Array(n);
  for (let v = 0; v < voices; v++) {
    tmp.fill(0);
    const pos = voices === 1 ? 0 : v / (voices - 1) - 0.5; // -0.5..0.5
    const cents = pos * detune + between(r, -1.5, 1.5);
    osc("saw", n, freq * Math.pow(2, cents / 1200), { out: tmp, phase: r() });
    const pan = pos * 1.6; // -0.8..0.8
    const gl = Math.cos(((pan + 1) * Math.PI) / 4) * gain;
    const gr = Math.sin(((pan + 1) * Math.PI) / 4) * gain;
    const end = Math.min(n, out.L.length - offset);
    for (let i = 0; i < end; i++) {
      out.L[offset + i] += tmp[i] * gl;
      out.R[offset + i] += tmp[i] * gr;
    }
  }
}

/** Exponential glide from f0 to f1 with time constant tau seconds (per-sample frequency array). */
export function glide(n: number, f0: number, f1: number, tau: number): Float32Array {
  const out = new Float32Array(n);
  const k = Math.exp(-1 / Math.max(1, tau * SR));
  let e = 1;
  for (let i = 0; i < n; i++) {
    out[i] = f1 + (f0 - f1) * e;
    e *= k;
  }
  return out;
}

/** Exponential sweep (equal ratio per second) from f0 to f1 over n samples, with optional curve > 1 for a late rise. */
export function sweep(n: number, f0: number, f1: number, curve = 1): Float32Array {
  const out = new Float32Array(n);
  const lr = Math.log(f1 / f0);
  if (curve === 1) {
    const k = n <= 1 ? 1 : Math.exp(lr / (n - 1));
    let f = f0;
    for (let i = 0; i < n; i++) {
      out[i] = f;
      f *= k;
    }
    return out;
  }
  for (let i = 0; i < n; i++) {
    const t = n <= 1 ? 1 : i / (n - 1);
    out[i] = f0 * Math.exp(lr * Math.pow(t, curve));
  }
  return out;
}

// ---------------------------------------------------------------- noise

export function white(n: number, r: () => number, out?: Float32Array): Float32Array {
  const o = out ?? new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] += r() * 2 - 1;
  return o;
}

/** Pink noise (Paul Kellet's refined filter), roughly unit peak. */
export function pink(n: number, r: () => number): Float32Array {
  const o = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    o[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return o;
}

// ---------------------------------------------------------------- envelopes

/**
 * ADSR envelope, n samples long. Times in seconds. The gate is held for `gate` seconds
 * (attack + decay + sustain), then the release runs. Attack is linear; decay and release are exponential.
 */
export function adsr(n: number, a: number, d: number, s: number, r: number, gate: number): Float32Array {
  const out = new Float32Array(n);
  const A = Math.max(1, Math.round(a * SR));
  const D = Math.max(1, d * SR);
  const Rr = Math.max(1, r * SR);
  const G = Math.max(1, Math.round(gate * SR));
  const kd = Math.exp(-4.6 / D);
  const kr = Math.exp(-6.9 / Rr);
  let level = 0;
  let dec = 1; // (level - s) / (1 - s) during decay
  let rel = 1;
  for (let i = 0; i < n; i++) {
    if (i < G) {
      if (i < A) level = i / A;
      else {
        level = s + (1 - s) * dec;
        dec *= kd;
      }
      out[i] = level;
    } else {
      out[i] = level * rel;
      rel *= kr;
    }
  }
  return out;
}

/** Fast attack then exponential decay: reaches 1 at `attack` s, then falls by 60 dB over `decay` s. */
export function perc(n: number, attack: number, decay: number, curve = 1): Float32Array {
  const out = new Float32Array(n);
  const A = Math.max(1, attack * SR);
  const k = Math.exp(-6.9 / Math.max(1, decay * SR));
  let e = 1;
  for (let i = 0; i < n; i++) {
    if (i < A) out[i] = curve === 1 ? i / A : Math.pow(i / A, curve);
    else {
      out[i] = e;
      e *= k;
    }
  }
  return out;
}

/** Piecewise breakpoint envelope: points are [timeSeconds, value], linear (or `exp` power-shaped) between. */
export function ramp(n: number, points: [number, number][], shape = 1): Float32Array {
  const out = new Float32Array(n);
  if (points.length === 0) return out;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    while (k < points.length - 1 && t > points[k + 1][0]) k++;
    if (t <= points[0][0]) out[i] = points[0][1];
    else if (k >= points.length - 1) out[i] = points[points.length - 1][1];
    else {
      const [t0, v0] = points[k];
      const [t1, v1] = points[k + 1];
      const u = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      out[i] = v0 + (v1 - v0) * Math.pow(clamp(u, 0, 1), shape);
    }
  }
  return out;
}

export function mulInPlace(a: Float32Array, b: Float32Array | number): Float32Array {
  if (typeof b === "number") for (let i = 0; i < a.length; i++) a[i] *= b;
  else for (let i = 0; i < a.length; i++) a[i] *= b[i] ?? 0;
  return a;
}

// ---------------------------------------------------------------- filters

export class OnePole {
  private z = 0;
  private a: number;
  constructor(cutoff: number, private readonly mode: "lp" | "hp" = "lp") {
    this.a = Math.exp((-2 * Math.PI * cutoff) / SR);
  }
  setCutoff(cutoff: number): void {
    this.a = Math.exp((-2 * Math.PI * cutoff) / SR);
  }
  tick(x: number): number {
    this.z = (1 - this.a) * x + this.a * this.z;
    return this.mode === "lp" ? this.z : x - this.z;
  }
  process(buf: Float32Array): Float32Array {
    for (let i = 0; i < buf.length; i++) buf[i] = this.tick(buf[i]);
    return buf;
  }
}

export type BiquadType = "lowpass" | "highpass" | "bandpass" | "peak" | "lowshelf" | "highshelf" | "notch";

/** RBJ cookbook biquad (transposed direct form II). */
export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;
  constructor(
    readonly type: BiquadType,
    freq: number,
    public q = 0.707,
    public gainDb = 0,
  ) {
    this.set(freq, q, gainDb);
  }

  set(freq: number, q = this.q, gainDb = this.gainDb): void {
    this.q = q;
    this.gainDb = gainDb;
    const f = clamp(freq, 10, SR * 0.49);
    const w0 = (2 * Math.PI * f) / SR;
    const cw = Math.cos(w0);
    const sw = Math.sin(w0);
    const alpha = sw / (2 * Math.max(0.05, q));
    const A = Math.pow(10, gainDb / 40);
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
    switch (this.type) {
      case "lowpass":
        b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "highpass":
        b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "bandpass": // constant 0 dB peak gain
        b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "notch":
        b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
        break;
      case "peak":
        b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A;
        break;
      case "lowshelf": {
        const sq = 2 * Math.sqrt(A) * alpha;
        b0 = A * (A + 1 - (A - 1) * cw + sq);
        b1 = 2 * A * (A - 1 - (A + 1) * cw);
        b2 = A * (A + 1 - (A - 1) * cw - sq);
        a0 = A + 1 + (A - 1) * cw + sq;
        a1 = -2 * (A - 1 + (A + 1) * cw);
        a2 = A + 1 + (A - 1) * cw - sq;
        break;
      }
      case "highshelf": {
        const sq = 2 * Math.sqrt(A) * alpha;
        b0 = A * (A + 1 + (A - 1) * cw + sq);
        b1 = -2 * A * (A - 1 + (A + 1) * cw);
        b2 = A * (A + 1 + (A - 1) * cw - sq);
        a0 = A + 1 - (A - 1) * cw + sq;
        a1 = 2 * (A - 1 - (A + 1) * cw);
        a2 = A + 1 - (A - 1) * cw - sq;
        break;
      }
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
  }

  tick(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }

  reset(): void {
    this.z1 = 0;
    this.z2 = 0;
  }

  /**
   * Filter `buf` in place. `freq` may be a per-sample cutoff array (a sweep); coefficients are then
   * recomputed every 16 samples, which is smooth enough for audible sweeps and cheap.
   */
  process(buf: Float32Array, freq?: Float32Array, from = 0, to = buf.length): Float32Array {
    for (let i = from; i < to; i++) {
      if (freq && (i - from) % 16 === 0) this.set(freq[i]);
      buf[i] = this.tick(buf[i]);
    }
    return buf;
  }
}

/** Convenience: filter a copy-free buffer with a fresh biquad. */
export function filter(buf: Float32Array, type: BiquadType, freq: number | Float32Array, q = 0.707, gainDb = 0): Float32Array {
  const f0 = typeof freq === "number" ? freq : freq[0];
  const bq = new Biquad(type, f0, q, gainDb);
  return bq.process(buf, typeof freq === "number" ? undefined : freq);
}

/** Two cascaded biquads (24 dB/oct). */
export function filter4(buf: Float32Array, type: "lowpass" | "highpass", freq: number | Float32Array, q = 0.707): Float32Array {
  filter(buf, type, freq, q);
  return filter(buf, type, freq, 0.707);
}

export function dcBlock(buf: Float32Array, r = 0.9995): Float32Array {
  let x1 = 0, y1 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = x - x1 + r * y1;
    x1 = x;
    y1 = y;
    buf[i] = y;
  }
  return buf;
}

// ---------------------------------------------------------------- colour

/** tanh saturation normalised so a full-scale input stays near full scale. */
export function saturate(buf: Float32Array, drive = 2, mix = 1): Float32Array {
  const norm = 1 / Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    buf[i] = x * (1 - mix) + Math.tanh(x * drive) * norm * mix;
  }
  return buf;
}

/** Cubic soft clip: linear below ~0.67, smooth knee to +/-1. */
export function softClip(buf: Float32Array): Float32Array {
  for (let i = 0; i < buf.length; i++) {
    const x = clamp(buf[i], -1.5, 1.5);
    buf[i] = x - (4 / 27) * x * x * x;
  }
  return buf;
}

// ---------------------------------------------------------------- placement and space

/** Equal-power pan (-1 left .. +1 right) of a mono source added into a stereo buffer at `offset`. */
export function addPanned(dst: Stereo, src: Float32Array, offset: number, gain = 1, pan = 0): void {
  const p = clamp(pan, -1, 1);
  const gl = Math.cos(((p + 1) * Math.PI) / 4) * gain * Math.SQRT2;
  const gr = Math.sin(((p + 1) * Math.PI) / 4) * gain * Math.SQRT2;
  const n = dst.L.length;
  const start = Math.max(0, -offset);
  const end = Math.min(src.length, n - offset);
  for (let i = start; i < end; i++) {
    dst.L[offset + i] += src[i] * gl;
    dst.R[offset + i] += src[i] * gr;
  }
}

/** Add a stereo source into a stereo buffer at `offset`. */
export function addStereo(dst: Stereo, src: Stereo, offset: number, gain = 1): void {
  const n = dst.L.length;
  const start = Math.max(0, -offset);
  const end = Math.min(src.L.length, n - offset);
  for (let i = start; i < end; i++) {
    dst.L[offset + i] += src.L[i] * gain;
    dst.R[offset + i] += src.R[i] * gain;
  }
}

/** Mid/side width: 0 = mono, 1 = unchanged, >1 wider. */
export function widen(st: Stereo, width: number): Stereo {
  for (let i = 0; i < st.L.length; i++) {
    const m = (st.L[i] + st.R[i]) * 0.5;
    const s = (st.L[i] - st.R[i]) * 0.5 * width;
    st.L[i] = m + s;
    st.R[i] = m - s;
  }
  return st;
}

/** Haas widening: mono source to stereo with the right channel delayed by `ms` and slightly darker. */
export function haas(src: Float32Array, ms = 12, gain = 1): Stereo {
  const d = Math.round((ms / 1000) * SR);
  const out = stereo(src.length + d);
  const lp = new OnePole(9000);
  for (let i = 0; i < src.length; i++) {
    out.L[i] += src[i] * gain;
    out.R[i + d] += lp.tick(src[i]) * gain * 0.92;
  }
  return out;
}

export interface ReverbOpts {
  /** 0..1, maps to comb feedback 0.7..0.98. */
  room?: number;
  /** High-frequency damping 0..1. */
  damp?: number;
  /** Stereo width 0..1. */
  width?: number;
  /** Pre-delay in seconds. */
  predelay?: number;
  /** Low cut on the reverb input (Hz), keeps the tail out of the kick and bass. */
  lowCut?: number;
  /** Extra seconds appended for the tail (output is longer than input only if `extend` is true). */
  extend?: boolean;
}

/**
 * Freeverb (Jezar's Schroeder/Moorer design): 8 parallel damped combs + 4 series allpasses per channel,
 * tunings scaled from 44.1 kHz to 48 kHz. Returns the wet signal only, same length as the input.
 */
export function reverb(input: Stereo, opts: ReverbOpts = {}): Stereo {
  const room = clamp(opts.room ?? 0.8, 0, 1);
  const damp = clamp(opts.damp ?? 0.4, 0, 1);
  const width = clamp(opts.width ?? 1, 0, 1);
  const fb = 0.7 + room * 0.28;
  const scale = SR / 44100;
  const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const apT = [556, 441, 341, 225];
  const spread = 23;
  const n = input.L.length;
  const pre = Math.round((opts.predelay ?? 0.02) * SR);
  const out = stereo(n);
  // mono, low-cut, pre-delayed input
  const x = new Float64Array(n);
  const hpL = new Biquad("highpass", opts.lowCut ?? 200, 0.6);
  for (let i = pre; i < n; i++) x[i] = hpL.tick(input.L[i - pre] + input.R[i - pre]) * 0.015;
  const wet1 = width / 2 + 0.5;
  const wet2 = (1 - width) / 2;
  const tank = (off: number, dst: Float32Array): void => {
    // all 8 combs share one buffer; per-comb read heads, damping state in locals
    const sizes = combT.map((t) => Math.round((t + off) * scale));
    const bases: number[] = [];
    let total = 0;
    for (const sz of sizes) {
      bases.push(total);
      total += sz;
    }
    const mem = new Float64Array(total);
    const [s0, s1, s2, s3, s4, s5, s6, s7] = sizes;
    const [b0, b1, b2, b3, b4, b5, b6, b7] = bases;
    let i0 = 0, i1 = 0, i2 = 0, i3 = 0, i4 = 0, i5 = 0, i6 = 0, i7 = 0;
    let f0 = 0, f1 = 0, f2 = 0, f3 = 0, f4 = 0, f5 = 0, f6 = 0, f7 = 0;
    const d1 = 1 - damp;
    const acc = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const xi = x[i];
      let y: number, sum = 0;
      y = mem[b0 + i0]; f0 = y * d1 + f0 * damp; mem[b0 + i0] = xi + f0 * fb; if (++i0 >= s0) i0 = 0; sum += y;
      y = mem[b1 + i1]; f1 = y * d1 + f1 * damp; mem[b1 + i1] = xi + f1 * fb; if (++i1 >= s1) i1 = 0; sum += y;
      y = mem[b2 + i2]; f2 = y * d1 + f2 * damp; mem[b2 + i2] = xi + f2 * fb; if (++i2 >= s2) i2 = 0; sum += y;
      y = mem[b3 + i3]; f3 = y * d1 + f3 * damp; mem[b3 + i3] = xi + f3 * fb; if (++i3 >= s3) i3 = 0; sum += y;
      y = mem[b4 + i4]; f4 = y * d1 + f4 * damp; mem[b4 + i4] = xi + f4 * fb; if (++i4 >= s4) i4 = 0; sum += y;
      y = mem[b5 + i5]; f5 = y * d1 + f5 * damp; mem[b5 + i5] = xi + f5 * fb; if (++i5 >= s5) i5 = 0; sum += y;
      y = mem[b6 + i6]; f6 = y * d1 + f6 * damp; mem[b6 + i6] = xi + f6 * fb; if (++i6 >= s6) i6 = 0; sum += y;
      y = mem[b7 + i7]; f7 = y * d1 + f7 * damp; mem[b7 + i7] = xi + f7 * fb; if (++i7 >= s7) i7 = 0; sum += y;
      acc[i] = sum;
    }
    for (const t of apT) {
      const size = Math.round((t + off) * scale);
      const buf = new Float64Array(size);
      let idx = 0;
      for (let i = 0; i < n; i++) {
        const b = buf[idx];
        const v = acc[i];
        acc[i] = b - v;
        buf[idx] = v + b * 0.5;
        if (++idx >= size) idx = 0;
      }
    }
    for (let i = 0; i < n; i++) dst[i] = acc[i];
  };
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  tank(0, l);
  tank(spread, r);
  for (let i = 0; i < n; i++) {
    out.L[i] = l[i] * wet1 + r[i] * wet2;
    out.R[i] = r[i] * wet1 + l[i] * wet2;
  }
  return out;
}

/**
 * Stereo ping-pong delay. Returns the wet signal only. Time in seconds; feedback 0..0.9;
 * a one-pole low-pass in the loop darkens each repeat.
 */
export function pingPong(input: Stereo, time: number, feedback = 0.4, lpHz = 4500): Stereo {
  const n = input.L.length;
  const d = Math.max(1, Math.round(time * SR));
  const bl = new Float32Array(d);
  const br = new Float32Array(d);
  const lpl = new OnePole(lpHz);
  const lpr = new OnePole(lpHz);
  const out = stereo(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const yl = bl[k];
    const yr = br[k];
    const mono = (input.L[i] + input.R[i]) * 0.5;
    // left feeds right and right feeds left: echoes bounce
    bl[k] = mono + lpr.tick(yr) * feedback;
    br[k] = lpl.tick(yl) * feedback;
    out.L[i] = yl;
    out.R[i] = yr;
    if (++k >= d) k = 0;
  }
  return out;
}

/**
 * Sidechain-style pump: a gain curve that dips to (1 - depth) at each trigger sample and recovers
 * with a smooth (1 - e^-t) curve over `release` seconds. `attack` seconds smooths the dip.
 */
export function pumpEnvelope(n: number, triggers: number[], depth: number, release = 0.18, attack = 0.004): Float32Array {
  const g = new Float32Array(n).fill(1);
  const R = Math.max(1, release * SR);
  const A = Math.max(1, attack * SR);
  const sorted = [...triggers].sort((a, b) => a - b);
  for (let t = 0; t < sorted.length; t++) {
    const s0 = sorted[t];
    const next = t + 1 < sorted.length ? sorted[t + 1] : n;
    const end = Math.min(n, next + Math.round(A));
    for (let i = Math.max(0, s0 - Math.round(A)); i < end; i++) {
      const dt = i - s0;
      let v: number;
      if (dt < 0) v = 1 - depth * ((dt + A) / A); // short pre-dip ramp so the dip itself does not click
      else v = 1 - depth * Math.exp((-dt / R) * 4);
      if (v < g[i]) g[i] = v;
    }
  }
  return g;
}

/** Linear fade in over `a` samples and fade out over `b` samples, in place. */
export function fadeEdges(buf: Float32Array, a: number, b: number): Float32Array {
  const n = buf.length;
  for (let i = 0; i < Math.min(a, n); i++) buf[i] *= i / a;
  for (let i = 0; i < Math.min(b, n); i++) buf[n - 1 - i] *= i / b;
  return buf;
}
