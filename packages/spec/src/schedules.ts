/**
 * Per-scene schedules: one pure function per scene type, (scene, framesPerBeat) => local frame timings.
 *
 * The worker's scene components animate from these numbers and the sound engine places effects from
 * the events they return (via buildTimeline), so visuals and sound can never drift apart.
 *
 * All frames are integers, local to the scene (0 = the scene's first frame), at 30 fps.
 * Every schedule has:
 *   durationInFrames  beats * framesPerBeat
 *   heroFrame         the frame where the scene is fully composed (used for stills)
 *   lastFrame         the last frame where something is still being triggered (a click, a check, a reveal)
 *   events            local sound/visual beats, sorted by frame
 */
import type { Action, Scene, SceneOf, SceneType, Screen } from "./spec.js";

// ---------------------------------------------------------------- constants

export const FPS = 30;
/** A transition is the incoming scene's entry effect over its first frames. */
export const TRANSITION_FRAMES = 10;
/**
 * First element appears this many frames into a scene whose entry is an effect (fade, rise, zoom,
 * whip, blur): it lands inside the transition. On a hard "cut" it appears on frame 0, so the cut
 * lands on composed content instead of an empty background (see startFrame).
 */
export const START = 6;
/** Frames a spring entrance needs to look settled. */
export const SETTLE = 12;
/** A scene must hold fully composed for at least this many frames before it ends. */
export const MIN_HOLD = 18;
/** The last trigger in a scene must land at least this many frames before the cut. */
export const END_GUARD = 8;
/** Prompt typing speed limits, in frames per (weighted) character. */
export const PROMPT_MIN_RATE = 0.8;
export const PROMPT_MAX_RATE = 1.8;
/** Typing speed for feature-demo "type" actions, frames per weighted character. */
export const DEMO_TYPE_RATE = 1.6;

export const EVENT_KINDS = [
  "cut",
  "whoosh",
  "reveal",
  "pop",
  "type",
  "click",
  "tick",
  "check",
  "count",
  "count-end",
  "riser",
  "drop",
  "hit",
  "outro",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export interface LocalEvent {
  frame: number;
  kind: EventKind;
  /** 0..1 */
  strength: number;
}

export interface ScheduleBase {
  type: SceneType;
  durationInFrames: number;
  heroFrame: number;
  lastFrame: number;
  events: LocalEvent[];
}

// ---------------------------------------------------------------- helpers

export function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Frames between revealed words: ~a third of a beat, never under 4 frames. */
export function wordGap(framesPerBeat: number): number {
  return Math.max(4, Math.round(framesPerBeat / 3));
}

/** Local frame of a scene's first element: 0 on a hard cut, START under an entry effect. */
export function startFrame(scene: Pick<Scene, "transition">): number {
  return scene.transition === "cut" ? 0 : START;
}

function ceilToBeat(frame: number, framesPerBeat: number): number {
  return Math.ceil(frame / framesPerBeat) * framesPerBeat;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/** Deterministic 32-bit hash of a string (FNV-1a). */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Seeded PRNG (mulberry32) returning floats in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Human typing rhythm: spaces and punctuation take longer; small seeded jitter. */
function charWeights(text: string, seed: string): number[] {
  const rnd = seededRandom(hashString(seed));
  return Array.from(text).map((ch) => {
    const jitter = 0.75 + rnd() * 0.5;
    if (ch === " ") return 1.5 * jitter;
    if (/[,.;:!?]/.test(ch)) return 2.4 * jitter;
    return jitter;
  });
}

/** Frame at which each character appears (char 0 at `start`). Nondecreasing. */
function typingFrames(weights: number[], start: number, rate: number): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    out.push(start + Math.round(acc));
    acc += weights[i]! * rate;
  }
  return out;
}

function weightedLength(weights: number[]): number {
  return weights.slice(0, -1).reduce((a, b) => a + b, 0);
}

/** One "type" event per keystroke, thinned to at most one every 2 frames. */
function typeEvents(frames: number[], strength: number): LocalEvent[] {
  const out: LocalEvent[] = [];
  let last = -999;
  for (const f of frames) {
    if (f - last >= 2) {
      out.push({ frame: f, kind: "type", strength });
      last = f;
    }
  }
  return out;
}

function sortEvents(events: LocalEvent[]): LocalEvent[] {
  return events
    .map((e) => ({ ...e, strength: round3(clamp(e.strength, 0, 1)) }))
    .sort((a, b) => a.frame - b.frame);
}

function finish<T extends ScheduleBase>(s: T): T {
  const d = s.durationInFrames;
  return { ...s, heroFrame: clamp(s.heroFrame, 0, d - 1), events: sortEvents(s.events) };
}

// ---------------------------------------------------------------- hook

export interface WordTiming {
  line: number;
  index: number;
  text: string;
  frame: number;
}

export interface HookSchedule extends ScheduleBase {
  type: "hook";
  /** Every word of every line, in reading order. */
  words: WordTiming[];
  /** Frame of the first word of each line. */
  lineFrames: number[];
  /** style "stat": the figure slams in and the label follows; null for style "words". */
  stat: { valueFrame: number; labelFrame: number } | null;
}

export function scheduleHook(scene: SceneOf<"hook">, framesPerBeat: number): HookSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const gap = wordGap(f);
  const events: LocalEvent[] = [];
  let stat: HookSchedule["stat"] = null;
  let cursor = s0;
  if (scene.props.style === "stat") {
    const valueFrame = s0;
    const labelFrame = s0 + Math.round(f * 0.75);
    stat = { valueFrame, labelFrame };
    events.push({ frame: valueFrame, kind: "hit", strength: 0.9 });
    events.push({ frame: labelFrame, kind: "reveal", strength: 0.4 });
    cursor = labelFrame + f;
  }
  const words: WordTiming[] = [];
  const lineFrames: number[] = [];
  scene.props.lines.forEach((line, li) => {
    if (li > 0) cursor += Math.round(gap * 0.6); // a breath between lines
    lineFrames.push(cursor);
    splitWords(line).forEach((w, wi) => {
      words.push({ line: li, index: wi, text: w, frame: cursor });
      cursor += gap;
    });
  });
  // Sound only on each line's first word (a reveal on the very first): a tick on every word reads
  // as clutter; the music carries the rest.
  words.forEach((w, i) => {
    if (i === 0 && !stat) events.push({ frame: w.frame, kind: "reveal", strength: 0.5 });
    else if (w.index === 0) events.push({ frame: w.frame, kind: "tick", strength: 0.22 });
  });
  const lastWord = words.length ? words[words.length - 1]!.frame : s0;
  const last = Math.max(lastWord, stat?.labelFrame ?? 0);
  return finish({ type: "hook", durationInFrames: d, heroFrame: last + SETTLE, lastFrame: last, events, words, lineFrames, stat });
}

// ---------------------------------------------------------------- problem

export interface ProblemSchedule extends ScheduleBase {
  type: "problem";
  headlineFrame: number;
  /** Frame each pain card lands. */
  painFrames: number[];
}

export function scheduleProblem(scene: SceneOf<"problem">, framesPerBeat: number): ProblemSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const n = scene.props.pains.length;
  const headlineFrame = s0;
  const first = s0 + Math.round(f * 0.75);
  const room = d - first - SETTLE - MIN_HOLD;
  const gap = n > 1 ? clamp(Math.floor(room / (n - 1)), 6, f) : 0;
  const painFrames = scene.props.pains.map((_, i) => first + i * gap);
  const events: LocalEvent[] = [{ frame: headlineFrame, kind: "reveal", strength: 0.4 }];
  painFrames.forEach((fr, i) => events.push({ frame: fr, kind: "pop", strength: 0.45 + 0.08 * i }));
  const last = painFrames[n - 1]!;
  return finish({ type: "problem", durationInFrames: d, heroFrame: last + SETTLE, lastFrame: last, events, headlineFrame, painFrames });
}

// ---------------------------------------------------------------- logo-reveal

export interface LogoRevealSchedule extends ScheduleBase {
  type: "logo-reveal";
  /** Brand mark lands (scene start: the usual music drop). */
  markFrame: number;
  /** Name starts to reveal. */
  nameFrame: number;
  /** Frame each character of brand.name appears (pass the brand name in). */
  letterFrames: number[];
  taglineFrame: number | null;
}

export function scheduleLogoReveal(
  scene: SceneOf<"logo-reveal">,
  framesPerBeat: number,
  brandName = "Brand",
): LogoRevealSchedule {
  const f = framesPerBeat;
  const d = scene.beats * f;
  const markFrame = 0;
  const nameFrame = Math.round(f * 0.75);
  const letterFrames = Array.from(brandName).map((_, i) => nameFrame + i);
  const lettersEnd = letterFrames.length ? letterFrames[letterFrames.length - 1]! : nameFrame;
  const taglineFrame = scene.props.tagline ? Math.max(lettersEnd, nameFrame) + f : null;
  const events: LocalEvent[] = [
    { frame: markFrame, kind: "hit", strength: 0.9 },
    { frame: nameFrame, kind: "reveal", strength: 0.5 },
  ];
  if (taglineFrame !== null) events.push({ frame: taglineFrame, kind: "reveal", strength: 0.3 });
  const last = taglineFrame ?? lettersEnd;
  return finish({
    type: "logo-reveal",
    durationInFrames: d,
    heroFrame: last + SETTLE,
    lastFrame: last,
    events,
    markFrame,
    nameFrame,
    letterFrames,
    taglineFrame,
  });
}

// ---------------------------------------------------------------- prompt

export interface PromptSchedule extends ScheduleBase {
  type: "prompt";
  composerFrame: number;
  labelFrame: number | null;
  typeStart: number;
  /** Frame each character of props.text appears. */
  charFrames: number[];
  typeEnd: number;
  /** Frames per weighted character actually used. */
  rate: number;
  /** Submit button press (on a beat when it fits). */
  submitFrame: number;
  /** Composer sends (text clears / lifts) after the press. */
  sentFrame: number;
}

export function schedulePrompt(scene: SceneOf<"prompt">, framesPerBeat: number): PromptSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const composerFrame = s0;
  const labelFrame = scene.props.label ? s0 + 2 : null;
  const typeStart = s0 + Math.max(10, Math.round(f * 0.75));
  const weights = charWeights(scene.props.text, `${scene.id}:${scene.props.text}`);
  const budget = d - typeStart - (f + 6 + 12);
  const wl = Math.max(1, weightedLength(weights));
  const rate = round3(clamp(budget / wl, PROMPT_MIN_RATE, PROMPT_MAX_RATE));
  const charFrames = typingFrames(weights, typeStart, rate);
  const typeEnd = charFrames.length ? charFrames[charFrames.length - 1]! : typeStart;
  let submitFrame = ceilToBeat(typeEnd + 6, f);
  if (submitFrame + 12 > d) submitFrame = typeEnd + 6;
  const sentFrame = submitFrame + 6;
  const events: LocalEvent[] = [
    { frame: composerFrame, kind: "whoosh", strength: 0.3 },
    ...typeEvents(charFrames, 0.3),
    { frame: submitFrame, kind: "click", strength: 0.75 },
  ];
  return finish({
    type: "prompt",
    durationInFrames: d,
    heroFrame: typeEnd + 4,
    lastFrame: sentFrame,
    events,
    composerFrame,
    labelFrame,
    typeStart,
    charFrames,
    typeEnd,
    rate,
    submitFrame,
    sentFrame,
  });
}

// ---------------------------------------------------------------- agent-working

export interface AgentWorkingSchedule extends ScheduleBase {
  type: "agent-working";
  titleFrame: number;
  /** Each step row appears (listed, dimmed). */
  rowFrames: number[];
  /** Each step becomes active (spinner starts). */
  activeFrames: number[];
  /** Each step completes (check lands). */
  checkFrames: number[];
  /** "Done" badge after the last check. */
  doneFrame: number;
  stepFrames: number;
}

export function scheduleAgentWorking(scene: SceneOf<"agent-working">, framesPerBeat: number): AgentWorkingSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const n = scene.props.steps.length;
  const titleFrame = s0;
  const rowFrames = scene.props.steps.map((_, i) => s0 + 4 + i * 3);
  const firstActive = Math.max(f, rowFrames[n - 1]! + 4);
  const raw = Math.floor((d - firstActive - 6 - SETTLE - MIN_HOLD) / n);
  const stepFrames = clamp(raw, 8, 2 * f);
  const activeFrames = scene.props.steps.map((_, i) => firstActive + i * stepFrames);
  const checkFrames = activeFrames.map((a) => a + stepFrames);
  const doneFrame = checkFrames[n - 1]! + 6;
  const events: LocalEvent[] = [{ frame: titleFrame, kind: "reveal", strength: 0.35 }];
  activeFrames.forEach((a) => events.push({ frame: a, kind: "tick", strength: 0.2 }));
  checkFrames.forEach((c, i) => events.push({ frame: c, kind: "check", strength: Math.min(0.9, 0.5 + 0.1 * i) }));
  events.push({ frame: doneFrame, kind: "pop", strength: 0.6 });
  return finish({
    type: "agent-working",
    durationInFrames: d,
    heroFrame: doneFrame + SETTLE,
    lastFrame: doneFrame,
    events,
    titleFrame,
    rowFrames,
    activeFrames,
    checkFrames,
    doneFrame,
    stepFrames,
  });
}

// ---------------------------------------------------------------- screens (shared)

export interface ScreenSchedule {
  /** Window/screen starts entering. */
  screenFrame: number;
  /** Each screen item (row/card/message) appears. */
  itemFrames: number[];
  /** Chart line/bars draw between these frames; null if the screen has no chart. */
  chart: { start: number; end: number } | null;
  /** Everything on the screen is in place. */
  readyFrame: number;
}

function scheduleScreen(screen: Screen, screenFrame: number, framesPerBeat: number): ScreenSchedule {
  const itemFrames = screen.items.map((_, i) => screenFrame + 8 + i * 3);
  const chart = screen.chart ? { start: screenFrame + 10, end: screenFrame + 10 + Math.max(20, 2 * framesPerBeat) } : null;
  const readyFrame = Math.max(itemFrames[itemFrames.length - 1] ?? screenFrame, chart?.end ?? 0, screenFrame + SETTLE);
  return { screenFrame, itemFrames, chart, readyFrame };
}

// ---------------------------------------------------------------- ui-showcase

export interface UiShowcaseSchedule extends ScheduleBase {
  type: "ui-showcase";
  headlineFrame: number | null;
  screen: ScreenSchedule;
  /** The camera move (push/pan/tilt) runs continuously between these frames. */
  camera: { start: number; end: number };
}

export function scheduleUiShowcase(scene: SceneOf<"ui-showcase">, framesPerBeat: number): UiShowcaseSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const headlineFrame = scene.props.headline ? s0 : null;
  const screenFrame = headlineFrame !== null ? s0 + Math.round(f / 2) : s0;
  const screen = scheduleScreen(scene.props.screen, screenFrame, f);
  const events: LocalEvent[] = [];
  if (headlineFrame !== null) events.push({ frame: headlineFrame, kind: "reveal", strength: 0.4 });
  events.push({ frame: screenFrame, kind: "whoosh", strength: 0.55 });
  return finish({
    type: "ui-showcase",
    durationInFrames: d,
    heroFrame: screen.readyFrame + SETTLE,
    lastFrame: screen.readyFrame,
    events,
    headlineFrame,
    screen,
    camera: { start: screenFrame, end: d },
  });
}

// ---------------------------------------------------------------- feature-demo

export interface ActionTiming {
  kind: Action["kind"];
  target: string;
  beat: number;
  /** Cursor starts travelling toward the target. */
  moveStart: number;
  /** Cursor arrives (on the action's beat). */
  arrive: number;
  /** Press frame for click/type (focus click), else null. */
  press: number | null;
  /** Release frame for click/type, else null. */
  release: number | null;
  /** type: frame each character appears; else empty. */
  charFrames: number[];
  /** highlight: ring/callout appears; else null. */
  highlightFrame: number | null;
  /** The action is complete. */
  end: number;
}

export interface FeatureDemoSchedule extends ScheduleBase {
  type: "feature-demo";
  headlineFrame: number;
  screen: ScreenSchedule;
  /** Cursor fades in. */
  cursorIn: number;
  actions: ActionTiming[];
  /** Zoom-punch on props.zoom: ease in to peak (lands on the key action), hold, ease out. */
  zoom: { anchor: string; inStart: number; peak: number; outStart: number; outEnd: number } | null;
}

export const CURSOR_TRAVEL_MIN = 10;

export function scheduleFeatureDemo(scene: SceneOf<"feature-demo">, framesPerBeat: number): FeatureDemoSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const headlineFrame = s0;
  const screenFrame = s0 + Math.round(f / 2);
  const screen = scheduleScreen(scene.props.screen, screenFrame, f);
  const firstArrive = (scene.props.actions[0]?.beat ?? 2) * f;
  // Cursor fades in once the screen is up, or earlier if the first action comes on beat 1.
  const cursorIn = Math.max(s0, Math.min(screenFrame + 8, firstArrive - 6));
  const travel = clamp(Math.round(f * 1.2), 12, 22);
  const events: LocalEvent[] = [
    { frame: headlineFrame, kind: "reveal", strength: 0.4 },
    { frame: screenFrame, kind: "whoosh", strength: 0.5 },
  ];
  const actions: ActionTiming[] = [];
  let prevEnd = cursorIn;
  for (const a of scene.props.actions) {
    const arrive = a.beat * f;
    const moveStart = Math.min(arrive, Math.max(prevEnd + 2, arrive - travel));
    let press: number | null = null;
    let release: number | null = null;
    let charFrames: number[] = [];
    let highlightFrame: number | null = null;
    let end = arrive;
    if (a.kind === "click") {
      press = arrive;
      release = arrive + 5;
      end = release;
      events.push({ frame: press, kind: "click", strength: 0.7 });
    } else if (a.kind === "type") {
      press = arrive;
      release = arrive + 4;
      const text = a.text ?? "";
      charFrames = typingFrames(charWeights(text, `${scene.id}:${a.beat}:${text}`), arrive + 6, DEMO_TYPE_RATE);
      end = (charFrames[charFrames.length - 1] ?? release) + 2;
      events.push({ frame: press, kind: "click", strength: 0.4 });
      events.push(...typeEvents(charFrames, 0.28));
    } else if (a.kind === "highlight") {
      highlightFrame = arrive;
      end = arrive + 10;
      events.push({ frame: arrive, kind: "pop", strength: 0.5 });
    }
    actions.push({ kind: a.kind, target: a.target, beat: a.beat, moveStart, arrive, press, release, charFrames, highlightFrame, end });
    prevEnd = end;
  }
  const lastEnd = prevEnd;
  let zoom: FeatureDemoSchedule["zoom"] = null;
  if (scene.props.zoom) {
    const key =
      actions.find((a) => a.target === scene.props.zoom) ?? actions.find((a) => a.kind === "click") ?? actions[0]!;
    const peak = key.arrive;
    const inStart = Math.max(screenFrame + 10, peak - 12);
    const outStart = Math.max(peak + 6, Math.min(d - 14, lastEnd + f));
    const outEnd = Math.min(d - 1, outStart + 12);
    zoom = { anchor: scene.props.zoom, inStart, peak, outStart, outEnd };
    events.push({ frame: peak, kind: "whoosh", strength: 0.4 });
  }
  return finish({
    type: "feature-demo",
    durationInFrames: d,
    // The scene component parks the cursor just off the target after each click, so the hero
    // still (at the zoom peak hold) never hides the button label.
    heroFrame: Math.max(lastEnd, screen.readyFrame) + SETTLE,
    lastFrame: lastEnd,
    events,
    headlineFrame,
    screen,
    cursorIn,
    actions,
    zoom,
  });
}

// ---------------------------------------------------------------- feature-grid

export interface FeatureGridSchedule extends ScheduleBase {
  type: "feature-grid";
  headlineFrame: number | null;
  cardFrames: number[];
  /** Icon draws in a moment after its card lands. */
  iconFrames: number[];
}

export function scheduleFeatureGrid(scene: SceneOf<"feature-grid">, framesPerBeat: number): FeatureGridSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const headlineFrame = scene.props.headline ? s0 : null;
  const cardStart = headlineFrame !== null ? s0 + Math.round(f / 2) : s0;
  const gap = Math.max(5, Math.round(f / 2));
  const cardFrames = scene.props.items.map((_, i) => cardStart + i * gap);
  const iconFrames = cardFrames.map((c) => c + 6);
  const events: LocalEvent[] = [];
  if (headlineFrame !== null) events.push({ frame: headlineFrame, kind: "reveal", strength: 0.4 });
  cardFrames.forEach((c) => events.push({ frame: c, kind: "pop", strength: 0.45 }));
  const last = iconFrames[iconFrames.length - 1]!;
  return finish({ type: "feature-grid", durationInFrames: d, heroFrame: last + SETTLE, lastFrame: last, events, headlineFrame, cardFrames, iconFrames });
}

// ---------------------------------------------------------------- stat

export interface StatSchedule extends ScheduleBase {
  type: "stat";
  labelFrame: number;
  countStart: number;
  countEnd: number;
}

/** Counter easing: easeOutQuart. */
export function statProgress(frame: number, countStart: number, countEnd: number): number {
  if (frame <= countStart) return 0;
  if (frame >= countEnd) return 1;
  const t = (frame - countStart) / (countEnd - countStart);
  return 1 - Math.pow(1 - t, 4);
}

/** The number to display at a local frame (already rounded to props.decimals). */
export function statValueAt(scene: SceneOf<"stat">, framesPerBeat: number, frame: number): number {
  const s = scheduleStat(scene, framesPerBeat);
  return roundTo(scene.props.value * statProgress(frame, s.countStart, s.countEnd), scene.props.decimals);
}

/** Format a stat value with grouping, decimals, prefix and suffix, e.g. "+23.4%". */
export function formatStat(value: number, props: SceneOf<"stat">["props"]): string {
  const num = value.toLocaleString("en-US", {
    minimumFractionDigits: props.decimals,
    maximumFractionDigits: props.decimals,
  });
  return `${props.prefix ?? ""}${num}${props.suffix ?? ""}`;
}

function roundTo(v: number, decimals: number): number {
  const m = Math.pow(10, decimals);
  return Math.round(v * m) / m;
}

export function scheduleStat(scene: SceneOf<"stat">, framesPerBeat: number): StatSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const countStart = s0 + 4;
  const labelFrame = s0 + Math.round(f / 2);
  const dur = clamp(d - countStart - SETTLE - MIN_HOLD, 20, Math.round(f * 3.5));
  let countEnd = Math.floor((countStart + dur) / f) * f;
  if (countEnd < countStart + 12) countEnd = countStart + dur;
  const events: LocalEvent[] = [];
  let lastTick = -999;
  let lastShown = roundTo(0, scene.props.decimals);
  for (let fr = countStart + 1; fr < countEnd - 2; fr++) {
    const shown = roundTo(scene.props.value * statProgress(fr, countStart, countEnd), scene.props.decimals);
    if (shown !== lastShown && fr - lastTick >= 3) {
      const p = (fr - countStart) / (countEnd - countStart);
      events.push({ frame: fr, kind: "count", strength: 0.2 + 0.4 * p });
      lastTick = fr;
    }
    lastShown = shown;
  }
  events.push({ frame: countEnd, kind: "count-end", strength: 0.9 });
  events.push({ frame: labelFrame, kind: "reveal", strength: 0.3 });
  return finish({ type: "stat", durationInFrames: d, heroFrame: countEnd + SETTLE, lastFrame: countEnd, events, labelFrame, countStart, countEnd });
}

// ---------------------------------------------------------------- tagline

export interface TaglineSchedule extends ScheduleBase {
  type: "tagline";
  words: { index: number; text: string; frame: number; emphasis: boolean }[];
  /** Accent colour sweeps over the emphasis words; null when emphasis is null. */
  emphasisFrame: number | null;
}

/** Indices of the words in `text` that make up `emphasis` (first match), or [] if not found. */
export function emphasisWordIndices(text: string, emphasis: string | null): number[] {
  if (!emphasis) return [];
  const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}'-]/gu, "");
  const words = splitWords(text).map(norm);
  const target = splitWords(emphasis).map(norm);
  if (!target.length) return [];
  for (let i = 0; i + target.length <= words.length; i++) {
    if (target.every((t, j) => words[i + j] === t)) return target.map((_, j) => i + j);
  }
  return [];
}

export function scheduleTagline(scene: SceneOf<"tagline">, framesPerBeat: number): TaglineSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const gap = wordGap(f);
  const emph = new Set(emphasisWordIndices(scene.props.text, scene.props.emphasis));
  const words = splitWords(scene.props.text).map((text, index) => ({ index, text, frame: s0 + index * gap, emphasis: emph.has(index) }));
  const lastWord = words[words.length - 1]?.frame ?? s0;
  const emphasisFrame = emph.size ? lastWord + 6 : null;
  // One reveal as the line starts; the emphasis hit is the payoff (no tick per word).
  const events: LocalEvent[] = words.length ? [{ frame: words[0]!.frame, kind: "reveal", strength: 0.45 }] : [];
  if (emphasisFrame !== null) events.push({ frame: emphasisFrame, kind: "hit", strength: 0.6 });
  const last = emphasisFrame ?? lastWord;
  return finish({ type: "tagline", durationInFrames: d, heroFrame: last + SETTLE, lastFrame: last, events, words, emphasisFrame });
}

// ---------------------------------------------------------------- cta

export interface CtaSchedule extends ScheduleBase {
  type: "cta";
  headlineFrame: number;
  buttonFrame: number;
  cursorIn: number;
  /** Cursor presses the button (on a beat). */
  clickFrame: number;
  urlFrame: number | null;
}

export function scheduleCta(scene: SceneOf<"cta">, framesPerBeat: number): CtaSchedule {
  const s0 = startFrame(scene);
  const f = framesPerBeat;
  const d = scene.beats * f;
  const headlineFrame = s0;
  const buttonFrame = s0 + Math.round(f * 0.75);
  const cursorIn = buttonFrame + 6;
  let clickFrame = ceilToBeat(cursorIn + 14, f);
  if (clickFrame + 8 + SETTLE + MIN_HOLD > d) clickFrame = cursorIn + 14;
  const urlFrame = scene.props.url ? clickFrame + Math.round(f / 2) : null;
  const events: LocalEvent[] = [
    { frame: headlineFrame, kind: "reveal", strength: 0.4 },
    { frame: buttonFrame, kind: "pop", strength: 0.55 },
    { frame: clickFrame, kind: "click", strength: 0.8 },
  ];
  if (urlFrame !== null) events.push({ frame: urlFrame, kind: "reveal", strength: 0.3 });
  const last = urlFrame ?? clickFrame + 5;
  return finish({ type: "cta", durationInFrames: d, heroFrame: last + SETTLE, lastFrame: last, events, headlineFrame, buttonFrame, cursorIn, clickFrame, urlFrame });
}

// ---------------------------------------------------------------- logo-outro

export interface LogoOutroSchedule extends ScheduleBase {
  type: "logo-outro";
  markFrame: number;
  nameFrame: number;
  urlFrame: number | null;
  /** Fade to black starts here and ends on the last frame. */
  fadeOutStart: number;
}

export function scheduleLogoOutro(scene: SceneOf<"logo-outro">, framesPerBeat: number): LogoOutroSchedule {
  const f = framesPerBeat;
  const d = scene.beats * f;
  const markFrame = 4;
  const nameFrame = markFrame + Math.round(f / 2);
  const urlFrame = scene.props.url ? nameFrame + f : null;
  const events: LocalEvent[] = [
    { frame: 0, kind: "outro", strength: 1 },
    { frame: nameFrame, kind: "reveal", strength: 0.5 },
  ];
  if (urlFrame !== null) events.push({ frame: urlFrame, kind: "reveal", strength: 0.3 });
  const last = urlFrame ?? nameFrame;
  return finish({
    type: "logo-outro",
    durationInFrames: d,
    heroFrame: last + SETTLE,
    lastFrame: last,
    events,
    markFrame,
    nameFrame,
    urlFrame,
    // A one-second fade (matches the music's tail), never before the lockup has settled.
    fadeOutStart: Math.max(last + SETTLE, d - 30),
  });
}

// ---------------------------------------------------------------- dispatch

export type SceneSchedule =
  | HookSchedule
  | ProblemSchedule
  | LogoRevealSchedule
  | PromptSchedule
  | AgentWorkingSchedule
  | UiShowcaseSchedule
  | FeatureDemoSchedule
  | FeatureGridSchedule
  | StatSchedule
  | TaglineSchedule
  | CtaSchedule
  | LogoOutroSchedule;

export type ScheduleOf<T extends SceneType> = Extract<SceneSchedule, { type: T }>;

export interface ScheduleContext {
  /** brand.name, used by logo-reveal letter timings. */
  brandName?: string;
}

/** Schedule for any scene. Pass ctx.brandName so logo-reveal letter frames match the name. */
export function scheduleScene<S extends Scene>(scene: S, framesPerBeat: number, ctx: ScheduleContext = {}): ScheduleOf<S["type"]> {
  const s = scene as Scene;
  let out: SceneSchedule;
  switch (s.type) {
    case "hook":
      out = scheduleHook(s, framesPerBeat);
      break;
    case "problem":
      out = scheduleProblem(s, framesPerBeat);
      break;
    case "logo-reveal":
      out = scheduleLogoReveal(s, framesPerBeat, ctx.brandName);
      break;
    case "prompt":
      out = schedulePrompt(s, framesPerBeat);
      break;
    case "agent-working":
      out = scheduleAgentWorking(s, framesPerBeat);
      break;
    case "ui-showcase":
      out = scheduleUiShowcase(s, framesPerBeat);
      break;
    case "feature-demo":
      out = scheduleFeatureDemo(s, framesPerBeat);
      break;
    case "feature-grid":
      out = scheduleFeatureGrid(s, framesPerBeat);
      break;
    case "stat":
      out = scheduleStat(s, framesPerBeat);
      break;
    case "tagline":
      out = scheduleTagline(s, framesPerBeat);
      break;
    case "cta":
      out = scheduleCta(s, framesPerBeat);
      break;
    case "logo-outro":
      out = scheduleLogoOutro(s, framesPerBeat);
      break;
  }
  return out as ScheduleOf<S["type"]>;
}

/** Scene-local hero frame (fully composed), used for stills. */
export function heroFrame(scene: Scene, framesPerBeat: number, ctx: ScheduleContext = {}): number {
  return scheduleScene(scene, framesPerBeat, ctx).heroFrame;
}
