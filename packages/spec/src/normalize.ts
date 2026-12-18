/**
 * normalizeSpec: fill defaults into a loosely written spec before the strict parse.
 * Only MISSING keys are filled (undefined); values that are present, including null, are kept.
 * Content the director must write (titles, copy, scenes) is never invented.
 */
import { PRESETS } from "./presets.js";
import { PRESET_NAMES, type PresetName, type VideoSpec } from "./spec.js";
import { lint, type LintResult } from "./lint.js";
import { formatIssues, VideoSpecSchema } from "./spec.js";

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function fill(target: Obj, defaults: Obj): Obj {
  for (const [k, v] of Object.entries(defaults)) {
    if (target[k] === undefined) target[k] = v;
  }
  return target;
}

function obj(parent: Obj, key: string): Obj {
  const cur = parent[key];
  if (isObj(cur)) return cur;
  if (cur === undefined) {
    const fresh: Obj = {};
    parent[key] = fresh;
    return fresh;
  }
  return {}; // wrong type: leave it for the schema to report
}

const SCENE_PROP_DEFAULTS: Record<string, Obj> = {
  hook: { style: "words", stat: null },
  problem: {},
  "logo-reveal": { tagline: null },
  prompt: { label: null, submit: "Send" },
  "agent-working": {},
  "ui-showcase": { headline: null, camera: "push" },
  "feature-demo": { zoom: null },
  "feature-grid": { headline: null },
  stat: { decimals: 0, prefix: null, suffix: null },
  tagline: { emphasis: null },
  cta: { url: null },
  "logo-outro": { url: null },
};

function normalizeScreen(screen: unknown) {
  if (!isObj(screen)) return;
  fill(screen, { nav: null, chart: null, primary: null });
  if (Array.isArray(screen.items)) {
    for (const item of screen.items) if (isObj(item)) fill(item, { value: null, status: "neutral" });
  }
}

/** Returns a deep copy of `input` with missing defaults filled. Never throws. */
export function normalizeSpec(input: unknown): unknown {
  if (!isObj(input)) return input;
  const spec = structuredClone(input) as Obj;
  fill(spec, { version: 1 });

  const style = obj(spec, "style");
  const presetName: PresetName = PRESET_NAMES.includes(style.preset as PresetName) ? (style.preset as PresetName) : "keynote-dark";
  const preset = PRESETS[presetName];
  const voIn = isObj(spec.voiceover) ? spec.voiceover : {};
  const spoken = voIn.mode === "upload" || voIn.mode === "tts";
  fill(style, { preset: presetName, background: preset.background, motion: preset.motion, grain: preset.grain, captions: spoken });

  const meta = obj(spec, "meta");
  fill(meta, { template: "saas-launch", language: "en", aspect: preset.aspect, resolution: "1080p", notes: null });

  const brand = obj(spec, "brand");
  fill(brand, { tagline: null, url: null, logoAssetUrl: null, fontDisplay: preset.fontDisplay, fontText: preset.fontText });
  const palette = obj(brand, "palette");
  fill(palette, { ...preset.palette });

  const scenes = Array.isArray(spec.scenes) ? spec.scenes : [];
  scenes.forEach((scene: unknown, i: number) => {
    if (!isObj(scene)) return;
    fill(scene, { id: `s${i + 1}`, transition: "cut", vo: null });
    const props = obj(scene, "props");
    const d = SCENE_PROP_DEFAULTS[String(scene.type)];
    if (d) fill(props, d);
    if (scene.type === "ui-showcase" || scene.type === "feature-demo") normalizeScreen(props.screen);
    if (scene.type === "feature-demo" && Array.isArray(props.actions)) {
      for (const a of props.actions) if (isObj(a)) fill(a, { text: null });
    }
  });

  const music = obj(spec, "music");
  const reveal = scenes.find((s: unknown) => isObj(s) && s.type === "logo-reveal") as Obj | undefined;
  fill(music, { bpm: 120, mood: preset.mood, dropSceneId: reveal && typeof reveal.id === "string" ? reveal.id : null });

  const vo = obj(spec, "voiceover");
  fill(vo, { mode: "none", audioUrl: null, provider: null, voice: null });

  return spec;
}

export interface ValidateResult extends LintResult {
  ok: boolean;
  /** The normalised spec. Parsed (typed) when the schema passed; otherwise the normalised input as-is. */
  spec: VideoSpec | unknown;
}

/** normalise + zod parse + lint. ok = schema passed and lint has no errors. */
export function validateSpec(input: unknown): ValidateResult {
  const normalized = normalizeSpec(input);
  const parsed = VideoSpecSchema.safeParse(normalized);
  if (!parsed.success) {
    return { ok: false, errors: formatIssues(parsed.error), warnings: [], spec: normalized };
  }
  const { errors, warnings } = lint(parsed.data);
  return { ok: errors.length === 0, errors, warnings, spec: parsed.data };
}
