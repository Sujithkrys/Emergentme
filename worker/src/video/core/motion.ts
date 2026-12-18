/**
 * Motion helpers, ported from the Breeders studio utils (generic parts only).
 * All scene timings come from @mintframe/spec schedules; these helpers only shape
 * the motion between those frames.
 */
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig, type SpringConfig } from "remotion";

/** 8px spacing grid (unscaled). Use theme.sp() for frame-relative spacing. */
export const u = (n: number) => n * 8;

/** Animations are authored in 30 fps units, so the render fps can change without re-timing. */
export const BASE_FPS = 30;

/** Current time in 30 fps units. */
export const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (frame * BASE_FPS) / fps;
};

export const toFrames = (units: number, fps: number) => Math.round((units * fps) / BASE_FPS);

export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  outBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  outQuart: (t: number) => 1 - Math.pow(1 - t, 4),
  linear: (t: number) => t,
};

/** Clamped interpolation between two times (default 0..1 with ease.out). */
export const ramp = (
  t: number,
  [t0, t1]: readonly [number, number],
  [v0, v1]: readonly [number, number] = [0, 1],
  easing: (x: number) => number = ease.out,
) => {
  if (t1 <= t0) return t >= t1 ? v1 : v0;
  return interpolate(t, [t0, t1], [v0, v1], { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
};

/** Piecewise keyframes; easing applies to each segment. Times must be increasing. */
export const kf = (t: number, times: number[], values: number[], easing: (x: number) => number = ease.inOut) => {
  // Guard against equal neighbouring times (interpolate requires strictly increasing input).
  const ts: number[] = [];
  const vs: number[] = [];
  times.forEach((x, i) => {
    const prev = ts.length ? ts[ts.length - 1]! : -Infinity;
    ts.push(x <= prev ? prev + 0.001 : x);
    vs.push(values[i]!);
  });
  if (ts.length === 1) return vs[0]!;
  return interpolate(t, ts, vs, { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
};

export const SPRING_POP: Partial<SpringConfig> = { damping: 14, stiffness: 170, mass: 0.7 };
export const SPRING_SOFT: Partial<SpringConfig> = { damping: 22, stiffness: 110, mass: 0.9 };
export const SPRING_CALM: Partial<SpringConfig> = { damping: 200, stiffness: 120, mass: 1 };

/** Spring 0..1 starting at `delay` (frames at 30 fps). */
export const pop = (t: number, delay = 0, config: Partial<SpringConfig> = SPRING_POP) =>
  t < delay ? 0 : spring({ frame: t - delay, fps: BASE_FPS, config });

/**
 * Entrance spring for a scene's first element. When it starts on (or before) the scene's first
 * frame, i.e. right on a hard cut, it starts half-way in, so the cut lands on visible content
 * rather than an empty stage. Later entrances are a plain pop().
 */
export const enterPop = (t: number, at: number, config: Partial<SpringConfig> = SPRING_POP) =>
  at <= 0 ? 0.5 + 0.5 * pop(t, at, config) : pop(t, at, config);

/** Start progress for a text entrance: partly revealed when it starts on the cut (frame <= 0). */
export const entranceFrom = (at: number) => (at <= 0 ? 0.35 : 0);

/** Scale that jumps up at `at` and springs back to 1: a "zoom-punch". */
export const punch = (t: number, at: number, amount = 0.08) =>
  t < at
    ? 1
    : interpolate(spring({ frame: t - at, fps: BASE_FPS, config: { damping: 16, stiffness: 200 } }), [0, 1], [1 + amount, 1]);

/** Simple linear typing (prefer schedule charFrames for anything with sound). */
export const typed = (text: string, t: number, start: number, perUnit: number) =>
  text.slice(0, Math.max(0, Math.floor((t - start) * perUnit)));

/** Number of characters visible at frame t, given per-character appearance frames. */
export const charsVisible = (charFrames: number[], t: number) => {
  let n = 0;
  for (const f of charFrames) {
    if (t >= f) n++;
    else break;
  }
  return n;
};

/** 0..1..0 press curve around `at` (2 frames down, 4 frames up). */
export const pressCurve = (t: number, at: number, release?: number) => {
  const up = release ?? at + 4;
  return ramp(t, [at - 2, at], [0, 1]) * ramp(t, [up - 1, up + 3], [1, 0]);
};

/** 0..1 progress of a ring/ripple starting at `at`, lasting `dur`. Returns 0 outside. */
export const ripple = (t: number, at: number, dur = 16) => (t < at || t > at + dur ? 0 : (t - at) / dur);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Smooth mask-rise + blur entrance values for a 0..1 progress. */
export const riseIn = (p: number, distance = 1) => ({
  opacity: Math.min(1, p * 1.4),
  y: (1 - p) * distance,
  blur: p < 0.98 ? (1 - p) * 10 : 0,
});
