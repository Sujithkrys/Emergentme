/**
 * House-rule lints (docs/ARCHITECTURE.md "lint"). Errors block rendering; warnings go back to the director.
 * lint() assumes the spec already passed the zod schema (types are right); it checks everything zod cannot.
 */
import { PRESETS } from "./presets.js";
import { END_GUARD, FPS, MIN_HOLD, PROMPT_MIN_RATE, emphasisWordIndices, scheduleScene, splitWords, formatStat } from "./schedules.js";
import { anchorExists, type Scene, type SceneType, type Screen, type VideoSpec } from "./spec.js";
import { VO_TAIL_SECONDS, VO_WORDS_PER_SECOND, framesPerBeatFor } from "./timeline.js";

export interface LintResult {
  errors: string[];
  warnings: string[];
}

// ---------------------------------------------------------------- limits

export const SCENE_COUNT = { min: 6, max: 14 } as const;
export const TOTAL_SECONDS = { min: 20, max: 60 } as const;
export const MIN_SHOT_SECONDS = 2.5;
export const CONTRAST = { inkOnBg: 7, accentOnBg: 3, mutedOnBg: 4.5, mutedOnSurface: 4.5, inkOnSurface: 4.5 } as const;
/** At most this many non-"cut" transitions per film, never two in a row. */
export const MAX_NON_CUT_TRANSITIONS = 2;
/** Beats per bar: the drop scene starts on a bar and the total is whole bars. */
export const BEATS_PER_BAR = 4;
/** feature-demo actions: at least this many beats apart, and the last by beats - ACTION_TAIL_BEATS. */
export const ACTION_MIN_GAP_BEATS = 2;
export const ACTION_TAIL_BEATS = 3;
/** accent2 must stay within this many degrees of hue of accent (one accent colour). */
export const ACCENT2_MAX_HUE_DELTA = 40;

/** Allowed beats per scene type (also capped by 4-16 in the schema and by MIN_SHOT_SECONDS at the bpm). */
export const BEAT_RANGES: Record<SceneType, { min: number; max: number }> = {
  hook: { min: 4, max: 12 },
  problem: { min: 6, max: 12 },
  "logo-reveal": { min: 4, max: 10 },
  prompt: { min: 6, max: 14 },
  "agent-working": { min: 6, max: 14 },
  "ui-showcase": { min: 4, max: 12 },
  "feature-demo": { min: 6, max: 16 },
  "feature-grid": { min: 4, max: 12 },
  stat: { min: 4, max: 10 },
  tagline: { min: 4, max: 10 },
  cta: { min: 4, max: 10 },
  "logo-outro": { min: 4, max: 10 },
};

/** Character limits (max characters) per text field. Blocks are designed to fit these in every aspect. */
export const TEXT_LIMITS = {
  meta: { title: 60, concept: 800, notes: 1500 },
  brand: { name: 24, tagline: 48, url: 32 },
  vo: 220,
  hook: { line: 28, totalWords: 8, statValue: 8, statLabel: 44 },
  problem: { headline: 40, pain: 44 },
  "logo-reveal": { tagline: 48 },
  prompt: { label: 24, text: 140, submit: 14 },
  "agent-working": { title: 36, step: 40 },
  "ui-showcase": { headline: 40 },
  "feature-demo": { headline: 40, typeText: 48, highlightText: 28 },
  "feature-grid": { headline: 40, title: 22, body: 64 },
  stat: { prefix: 3, suffix: 6, label: 48, formatted: 10 },
  tagline: { text: 48, emphasis: 24 },
  cta: { headline: 40, button: 20, url: 32 },
  "logo-outro": { url: 32 },
  screen: { appName: 18, title: 32, nav: 16, itemId: 24, itemLabel: 36, chatItemLabel: 90, itemValue: 16, primary: 18 },
} as const;

export const ITEM_ID_RE = /^[a-z0-9][a-z0-9-]*$/;
export const SCENE_ID_RE = /^[a-z][a-z0-9-]{0,23}$/;

// ---------------------------------------------------------------- colour

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Hue in degrees (0..360) and saturation (0..1) of a hex colour (HSL). */
export function hueSat(hex: string): { hue: number; sat: number } {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { hue: 0, sat: 0 };
  const sat = d / (1 - Math.abs(2 * l - 1));
  let hue: number;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return { hue, sat };
}

function hueDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// ---------------------------------------------------------------- lint

export function voFits(vo: string, sceneFrames: number): boolean {
  return splitWords(vo).length / VO_WORDS_PER_SECOND <= sceneFrames / FPS - VO_TAIL_SECONDS;
}

/** Max VO words a scene of this length can carry. */
export function maxVoWords(sceneFrames: number): number {
  return Math.floor((sceneFrames / FPS - VO_TAIL_SECONDS) * VO_WORDS_PER_SECOND + 1e-9);
}

/**
 * Media URLs in a spec must point at uploaded files (https, or the local Supabase on 127.0.0.1 /
 * localhost), never at private networks or cloud metadata. The worker additionally requires the
 * project's own storage origin; this lint catches it before anything is queued.
 */
export function mediaUrlProblem(url: string | null): string | null {
  if (url === null) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "not a valid URL";
  }
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const local = host === "127.0.0.1" || host === "localhost";
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) return "must be an https URL of an uploaded file";
  if (u.username || u.password) return "must not contain credentials";
  const privateIp =
    /^(10|127|0)\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^(::1?|f[cd][0-9a-f]{2}:.*|fe80:.*)$/.test(host) ||
    host.endsWith(".internal") ||
    host.endsWith(".local");
  if (privateIp && !local) return "must not point at a private or internal address";
  return null;
}

export function lint(spec: VideoSpec): LintResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fpb = framesPerBeatFor(spec.music.bpm);
  const scenes = spec.scenes;

  const text = (path: string, value: string | null, max: number) => {
    if (value === null) return;
    if (value.trim().length === 0) errors.push(`${path}: must not be blank`);
    else if (value.length > max) errors.push(`${path}: ${value.length} characters, max ${max} ("${value}")`);
  };

  // --- structure
  if (scenes.length < SCENE_COUNT.min || scenes.length > SCENE_COUNT.max) {
    errors.push(`scenes: ${scenes.length} scenes, need ${SCENE_COUNT.min}-${SCENE_COUNT.max}`);
  }
  const totalFrames = scenes.reduce((a, s) => a + s.beats * fpb, 0);
  const totalSec = totalFrames / FPS;
  if (totalSec < TOTAL_SECONDS.min || totalSec > TOTAL_SECONDS.max) {
    errors.push(`scenes: total length ${totalSec.toFixed(1)} s, need ${TOTAL_SECONDS.min}-${TOTAL_SECONDS.max} s at ${spec.music.bpm} bpm`);
  }
  if (scenes.length && scenes[0]!.type !== "hook") errors.push(`scenes[0]: first scene must be "hook", got "${scenes[0]!.type}"`);
  const lastScene = scenes[scenes.length - 1];
  if (lastScene && lastScene.type !== "logo-outro") {
    errors.push(`scenes[${scenes.length - 1}]: last scene must be "logo-outro" (the score resolves on it), got "${lastScene.type}"`);
  }
  const reveals = scenes.filter((s) => s.type === "logo-reveal").length;
  const outros = scenes.filter((s) => s.type === "logo-outro").length;
  if (reveals + outros === 0) errors.push(`scenes: the brand needs a "logo-reveal" or "logo-outro" scene`);
  if (reveals > 1) errors.push(`scenes: ${reveals} "logo-reveal" scenes, at most 1`);
  if (outros > 1) errors.push(`scenes: ${outros} "logo-outro" scenes, at most 1`);

  const ids = new Set<string>();
  scenes.forEach((s, i) => {
    if (ids.has(s.id)) errors.push(`scenes[${i}].id: duplicate id "${s.id}"`);
    ids.add(s.id);
    if (!SCENE_ID_RE.test(s.id)) errors.push(`scenes[${i}].id: "${s.id}" must be a short lowercase slug like s1`);
  });

  if (spec.music.dropSceneId !== null) {
    const idx = scenes.findIndex((s) => s.id === spec.music.dropSceneId);
    if (idx < 0) errors.push(`music.dropSceneId: "${spec.music.dropSceneId}" is not a scene id`);
    else {
      const beatsBefore = scenes.slice(0, idx).reduce((a, s) => a + s.beats, 0);
      const dropFrom = beatsBefore * fpb;
      if (dropFrom < 2 * FPS) warnings.push(`music.dropSceneId: the drop at ${(dropFrom / FPS).toFixed(1)} s leaves no room for a riser; drop on a later scene (usually logo-reveal)`);
      if (beatsBefore % BEATS_PER_BAR !== 0) warnings.push(`music.dropSceneId: the scenes before the drop add up to ${beatsBefore} beats; make it a multiple of ${BEATS_PER_BAR} so the drop lands on a bar`);
    }
  } else if (reveals > 0) {
    warnings.push(`music.dropSceneId: null; set it to the logo-reveal scene so the music drops on the reveal`);
  }

  const totalBeats = scenes.reduce((a, s) => a + s.beats, 0);
  if (totalBeats % BEATS_PER_BAR !== 0) warnings.push(`scenes: total ${totalBeats} beats; make it a multiple of ${BEATS_PER_BAR} so the final chord lands on the outro`);

  // --- transitions
  const nonCut = scenes.map((s, i) => ({ i, t: s.transition })).filter((x) => x.t !== "cut");
  if (nonCut.length > MAX_NON_CUT_TRANSITIONS) warnings.push(`scenes: ${nonCut.length} non-cut transitions; use cut almost everywhere, at most ${MAX_NON_CUT_TRANSITIONS} others (whip or zoom into the drop scene, fade into logo-outro)`);
  for (let k = 1; k < nonCut.length; k++) {
    if (nonCut[k]!.i === nonCut[k - 1]!.i + 1) warnings.push(`scenes[${nonCut[k]!.i}].transition: "${nonCut[k]!.t}" right after "${nonCut[k - 1]!.t}"; never two non-cut transitions in a row`);
  }

  // --- urls
  const urls: [string, string | null][] = [["brand.url", spec.brand.url]];
  scenes.forEach((s, i) => {
    if (s.type === "cta" || s.type === "logo-outro") urls.push([`scenes[${i}].props.url`, s.props.url]);
  });
  if (new Set(urls.map(([, u]) => u)).size > 1) warnings.push(`urls: ${urls.map(([k, u]) => `${k}=${u === null ? "null" : `"${u}"`}`).join(", ")}; use the identical string everywhere, or null everywhere`);

  // --- meta / brand
  text("meta.title", spec.meta.title, TEXT_LIMITS.meta.title);
  text("meta.notes", spec.meta.notes, TEXT_LIMITS.meta.notes);
  text("meta.concept", spec.meta.concept, TEXT_LIMITS.meta.concept);
  text("brand.name", spec.brand.name, TEXT_LIMITS.brand.name);
  text("brand.tagline", spec.brand.tagline, TEXT_LIMITS.brand.tagline);
  text("brand.url", spec.brand.url, TEXT_LIMITS.brand.url);

  // --- palette
  const p = spec.brand.palette;
  const inkBg = contrastRatio(p.ink, p.bg);
  if (inkBg < CONTRAST.inkOnBg) errors.push(`brand.palette: ink ${p.ink} on bg ${p.bg} contrast ${inkBg.toFixed(2)}:1, need >= ${CONTRAST.inkOnBg}:1`);
  const accBg = contrastRatio(p.accent, p.bg);
  if (accBg < CONTRAST.accentOnBg) errors.push(`brand.palette: accent ${p.accent} on bg ${p.bg} contrast ${accBg.toFixed(2)}:1, need >= ${CONTRAST.accentOnBg}:1`);
  const mutedBg = contrastRatio(p.muted, p.bg);
  if (mutedBg < CONTRAST.mutedOnBg) warnings.push(`brand.palette: muted ${p.muted} on bg ${p.bg} contrast ${mutedBg.toFixed(2)}:1, aim for >= ${CONTRAST.mutedOnBg}:1 so labels stay legible`);
  const mutedSurface = contrastRatio(p.muted, p.surface);
  if (mutedSurface < CONTRAST.mutedOnSurface) warnings.push(`brand.palette: muted ${p.muted} on surface ${p.surface} contrast ${mutedSurface.toFixed(2)}:1, aim for >= ${CONTRAST.mutedOnSurface}:1`);
  const inkSurface = contrastRatio(p.ink, p.surface);
  if (inkSurface < CONTRAST.inkOnSurface) warnings.push(`brand.palette: ink ${p.ink} on surface ${p.surface} contrast ${inkSurface.toFixed(2)}:1, aim for >= ${CONTRAST.inkOnSurface}:1 (text on cards)`);
  if (p.accent2 !== null) {
    const a = hueSat(p.accent);
    const b = hueSat(p.accent2);
    const dh = hueDelta(a.hue, b.hue);
    if (dh > ACCENT2_MAX_HUE_DELTA) warnings.push(`brand.palette: accent2 ${p.accent2} is ${Math.round(dh)} degrees of hue away from accent ${p.accent}; one accent colour only (accent2 is a gradient stop in the same hue family) or set it to null`);
  }
  for (const key of ["bg", "surface"] as const) {
    const { sat } = hueSat(p[key]);
    const lum = relativeLuminance(p[key]);
    if (sat > 0.6 && lum > 0.05 && lum < 0.85) warnings.push(`brand.palette.${key}: ${p[key]} is a strong colour; keep bg and surface near-neutral so the accent stays the only accent`);
  }
  if (spec.style.preset !== "social-reel" && PRESETS[spec.style.preset].aspect !== spec.meta.aspect && spec.meta.aspect === "9:16") {
    warnings.push(`style.preset: "${spec.style.preset}" is designed for landscape/square; "social-reel" is built for 9:16`);
  }

  // --- voiceover / captions
  const vo = spec.voiceover;
  if (vo.mode === "upload" && !vo.audioUrl) errors.push(`voiceover.audioUrl: required when mode is "upload"`);
  for (const [field, url] of [
    ["voiceover.audioUrl", vo.audioUrl],
    ["brand.logoAssetUrl", spec.brand.logoAssetUrl],
  ] as const) {
    const problem = mediaUrlProblem(url);
    if (problem) errors.push(`${field}: ${problem}`);
  }
  if (vo.mode === "tts" && (!vo.provider || !vo.voice)) errors.push(`voiceover: provider and voice are required when mode is "tts"`);
  const voLines = scenes.filter((s) => s.vo).length;
  if (spec.style.captions && vo.mode === "none") warnings.push(`style.captions: true with voiceover mode "none"; nothing is spoken, so captions should be false (the vo lines become the .srt script)`);
  else if (spec.style.captions && voLines === 0) warnings.push(`style.captions: on, but no scene has a vo line to caption`);
  if (!spec.style.captions && vo.mode !== "none") warnings.push(`style.captions: false with voiceover mode "${vo.mode}"; turn captions on so the film reads with sound off`);
  if (vo.mode !== "none" && voLines === 0) errors.push(`voiceover.mode: "${vo.mode}" but no scene has a vo line`);

  // --- scenes
  scenes.forEach((scene, i) => {
    const at = `scenes[${i}] (${scene.id} ${scene.type})`;
    const d = scene.beats * fpb;
    const range = BEAT_RANGES[scene.type];
    if (scene.beats < range.min || scene.beats > range.max) {
      errors.push(`${at}.beats: ${scene.beats}, "${scene.type}" needs ${range.min}-${range.max}`);
    }
    if (d / FPS < MIN_SHOT_SECONDS - 1e-9) {
      errors.push(`${at}.beats: ${scene.beats} beats = ${(d / FPS).toFixed(2)} s at ${spec.music.bpm} bpm; shots must be >= ${MIN_SHOT_SECONDS} s (use >= ${Math.ceil((MIN_SHOT_SECONDS * FPS) / fpb)} beats)`);
    }
    if (scene.vo !== null) {
      text(`${at}.vo`, scene.vo, TEXT_LIMITS.vo);
      if (!voFits(scene.vo, d)) {
        const words = splitWords(scene.vo).length;
        errors.push(`${at}.vo: ${words} words needs ${(words / VO_WORDS_PER_SECOND).toFixed(1)} s but the scene allows ${(d / FPS - VO_TAIL_SECONDS).toFixed(1)} s; max ${maxVoWords(d)} words or add beats`);
      }
    }
    if (i > 0 && scenes[i - 1]!.type === scene.type) {
      errors.push(`${at}: same type as the previous scene; no two adjacent scenes share a type`);
    }
    lintSceneProps(scene, at, text, errors, warnings);

    // content must fit the beats: everything triggered before the cut, then a readable hold
    const sched = scheduleScene(scene, fpb, { brandName: spec.brand.name });
    if (scene.type === "prompt" && "rate" in sched && sched.rate <= PROMPT_MIN_RATE && sched.heroFrame > d - MIN_HOLD) {
      errors.push(`${at}.props.text: too long to type in ${scene.beats} beats; shorten it or add beats`);
    } else if (sched.lastFrame > d - END_GUARD || sched.heroFrame > d - MIN_HOLD) {
      const needFrames = Math.max(sched.lastFrame + END_GUARD, sched.heroFrame + MIN_HOLD);
      errors.push(`${at}: content needs ${Math.ceil(needFrames / fpb)} beats to play and hold (has ${scene.beats}); cut content or add beats`);
    }
  });

  return { errors, warnings };
}

type TextCheck = (path: string, value: string | null, max: number) => void;

function lintScreen(screen: Screen, at: string, text: TextCheck, errors: string[]) {
  const L = TEXT_LIMITS.screen;
  text(`${at}.appName`, screen.appName, L.appName);
  text(`${at}.title`, screen.title, L.title);
  (screen.nav ?? []).forEach((n, i) => text(`${at}.nav[${i}]`, n, L.nav));
  text(`${at}.primary`, screen.primary, L.primary);
  const seen = new Set<string>();
  screen.items.forEach((item, i) => {
    if (seen.has(item.id)) errors.push(`${at}.items[${i}].id: duplicate item id "${item.id}"`);
    seen.add(item.id);
    if (!ITEM_ID_RE.test(item.id) || item.id.length > L.itemId) errors.push(`${at}.items[${i}].id: "${item.id}" must be a lowercase slug (a-z, 0-9, -), max ${L.itemId}`);
    text(`${at}.items[${i}].label`, item.label, screen.kind === "chat" ? L.chatItemLabel : L.itemLabel);
    text(`${at}.items[${i}].value`, item.value, L.itemValue);
  });
  if (screen.kind === "analytics" && screen.chart === null) errors.push(`${at}.chart: an "analytics" screen needs 4-12 chart points`);
  if (screen.chart && screen.chart.some((v) => !Number.isFinite(v))) errors.push(`${at}.chart: points must be finite numbers`);
}

function lintSceneProps(scene: Scene, at: string, text: TextCheck, errors: string[], warnings: string[]) {
  const pp = `${at}.props`;
  switch (scene.type) {
    case "hook": {
      const L = TEXT_LIMITS.hook;
      scene.props.lines.forEach((l, i) => text(`${pp}.lines[${i}]`, l, L.line));
      const words = scene.props.lines.reduce((a, l) => a + splitWords(l).length, 0);
      if (words > L.totalWords) errors.push(`${pp}.lines: ${words} words, max ${L.totalWords} across all lines`);
      if (scene.props.style === "stat" && scene.props.stat === null) errors.push(`${pp}.stat: required when style is "stat"`);
      if (scene.props.style === "words" && scene.props.stat !== null) errors.push(`${pp}.stat: must be null when style is "words"`);
      if (scene.props.stat) {
        text(`${pp}.stat.value`, scene.props.stat.value, L.statValue);
        text(`${pp}.stat.label`, scene.props.stat.label, L.statLabel);
      }
      break;
    }
    case "problem": {
      const L = TEXT_LIMITS.problem;
      text(`${pp}.headline`, scene.props.headline, L.headline);
      scene.props.pains.forEach((x, i) => text(`${pp}.pains[${i}]`, x, L.pain));
      break;
    }
    case "logo-reveal":
      text(`${pp}.tagline`, scene.props.tagline, TEXT_LIMITS["logo-reveal"].tagline);
      break;
    case "prompt": {
      const L = TEXT_LIMITS.prompt;
      text(`${pp}.label`, scene.props.label, L.label);
      text(`${pp}.text`, scene.props.text, L.text);
      text(`${pp}.submit`, scene.props.submit, L.submit);
      break;
    }
    case "agent-working": {
      const L = TEXT_LIMITS["agent-working"];
      text(`${pp}.title`, scene.props.title, L.title);
      scene.props.steps.forEach((x, i) => text(`${pp}.steps[${i}]`, x, L.step));
      break;
    }
    case "ui-showcase":
      text(`${pp}.headline`, scene.props.headline, TEXT_LIMITS["ui-showcase"].headline);
      lintScreen(scene.props.screen, `${pp}.screen`, text, errors);
      break;
    case "feature-demo": {
      const L = TEXT_LIMITS["feature-demo"];
      text(`${pp}.headline`, scene.props.headline, L.headline);
      lintScreen(scene.props.screen, `${pp}.screen`, text, errors);
      let prevBeat = 0;
      scene.props.actions.forEach((a, i) => {
        const ap = `${pp}.actions[${i}]`;
        if (!anchorExists(scene.props.screen, a.target)) errors.push(`${ap}.target: anchor "${a.target}" does not exist in the screen`);
        if (a.beat < 1 || a.beat > scene.beats - 1) errors.push(`${ap}.beat: ${a.beat}, must be 1-${scene.beats - 1}`);
        if (i > 0 && a.beat <= prevBeat) errors.push(`${ap}.beat: ${a.beat}, beats must strictly increase (previous ${prevBeat})`);
        else if (i > 0 && a.beat - prevBeat < ACTION_MIN_GAP_BEATS) warnings.push(`${ap}.beat: ${a.beat} is only ${a.beat - prevBeat} beat after the previous action; keep actions at least ${ACTION_MIN_GAP_BEATS} beats apart`);
        if (i === scene.props.actions.length - 1 && a.beat > scene.beats - ACTION_TAIL_BEATS && a.beat <= scene.beats - 1) warnings.push(`${ap}.beat: last action at beat ${a.beat}; put it by beat ${scene.beats - ACTION_TAIL_BEATS} so the result holds before the cut`);
        prevBeat = a.beat;
        if (a.kind === "type") {
          if (!a.text) errors.push(`${ap}.text: required for a "type" action`);
          else text(`${ap}.text`, a.text, L.typeText);
        } else if (a.kind === "highlight") {
          text(`${ap}.text`, a.text, L.highlightText);
        } else if (a.text !== null) {
          warnings.push(`${ap}.text: ignored for a "${a.kind}" action; set it to null`);
        }
      });
      if (scene.props.zoom !== null) {
        if (!anchorExists(scene.props.screen, scene.props.zoom)) errors.push(`${pp}.zoom: anchor "${scene.props.zoom}" does not exist in the screen`);
        else if (!scene.props.actions.some((a) => a.target === scene.props.zoom)) warnings.push(`${pp}.zoom: no action targets "${scene.props.zoom}"; the zoom-punch should land on an action`);
      }
      break;
    }
    case "feature-grid": {
      const L = TEXT_LIMITS["feature-grid"];
      text(`${pp}.headline`, scene.props.headline, L.headline);
      scene.props.items.forEach((it, i) => {
        text(`${pp}.items[${i}].title`, it.title, L.title);
        text(`${pp}.items[${i}].body`, it.body, L.body);
      });
      const titles = new Set(scene.props.items.map((it) => it.title.toLowerCase()));
      if (titles.size !== scene.props.items.length) warnings.push(`${pp}.items: duplicate titles`);
      const icons = new Set(scene.props.items.map((it) => it.icon));
      if (icons.size !== scene.props.items.length) warnings.push(`${pp}.items: repeated icon; give each card its own icon`);
      break;
    }
    case "stat": {
      const L = TEXT_LIMITS.stat;
      text(`${pp}.prefix`, scene.props.prefix, L.prefix);
      text(`${pp}.suffix`, scene.props.suffix, L.suffix);
      text(`${pp}.label`, scene.props.label, L.label);
      if (!Number.isFinite(scene.props.value)) errors.push(`${pp}.value: must be a finite number`);
      else {
        if (scene.props.value <= 0) warnings.push(`${pp}.value: a counter should roll up to a positive number`);
        const formatted = formatStat(scene.props.value, scene.props);
        if (formatted.length > L.formatted) errors.push(`${pp}: "${formatted}" is ${formatted.length} characters, max ${L.formatted}; use a suffix like "k" or "M"`);
      }
      break;
    }
    case "tagline": {
      const L = TEXT_LIMITS.tagline;
      text(`${pp}.text`, scene.props.text, L.text);
      text(`${pp}.emphasis`, scene.props.emphasis, L.emphasis);
      if (scene.props.emphasis && emphasisWordIndices(scene.props.text, scene.props.emphasis).length === 0) {
        errors.push(`${pp}.emphasis: "${scene.props.emphasis}" must be a word or phrase that appears in text`);
      }
      break;
    }
    case "cta": {
      const L = TEXT_LIMITS.cta;
      text(`${pp}.headline`, scene.props.headline, L.headline);
      text(`${pp}.button`, scene.props.button, L.button);
      text(`${pp}.url`, scene.props.url, L.url);
      break;
    }
    case "logo-outro":
      text(`${pp}.url`, scene.props.url, TEXT_LIMITS["logo-outro"].url);
      break;
  }
}
