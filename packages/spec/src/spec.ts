/**
 * The VideoSpec: the plan the director writes and the worker renders.
 * Source of truth for docs/ARCHITECTURE.md "The VideoSpec".
 *
 * Rules (required by Claude structured outputs):
 * - every object is strict (additionalProperties: false)
 * - every property is required; absent values are null
 * - no recursion
 * Character limits and per-type beat ranges live in lint.ts, not here.
 */
import { z } from "zod";
import { ICONS } from "./icons.js";

// ---------------------------------------------------------------- primitives

export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export const Hex = z.string().regex(HEX_RE, "must be a hex colour like #1A2B3C");

export const ASPECTS = ["16:9", "9:16", "1:1"] as const;
export const RESOLUTIONS = ["720p", "1080p"] as const;
export const TEMPLATES = ["saas-launch", "custom"] as const;
export const PRESET_NAMES = ["keynote-dark", "minimal-light", "playful", "social-reel"] as const;
export const BACKGROUNDS = ["solid", "spotlight", "grid", "mesh"] as const;
export const MOTIONS = ["calm", "punchy"] as const;
export const MOODS = ["driving", "uplifting", "minimal", "cinematic"] as const;
export const VO_MODES = ["none", "upload", "tts"] as const;
export const TRANSITIONS = ["cut", "fade", "rise", "zoom", "whip", "blur"] as const;
export const FONT_FAMILIES = ["Inter", "Inter Tight", "Geist", "Figtree", "Sora"] as const;
export const SCREEN_KINDS = ["dashboard", "table", "chat", "editor", "kanban", "analytics"] as const;
export const ITEM_STATUSES = ["neutral", "good", "warn", "accent"] as const;
export const ACTION_KINDS = ["move", "click", "type", "highlight"] as const;
export const CAMERAS = ["push", "pan", "tilt"] as const;

export const SCENE_TYPES = [
  "hook",
  "problem",
  "logo-reveal",
  "prompt",
  "agent-working",
  "ui-showcase",
  "feature-demo",
  "feature-grid",
  "stat",
  "tagline",
  "cta",
  "logo-outro",
] as const;

export type Aspect = (typeof ASPECTS)[number];
export type Resolution = (typeof RESOLUTIONS)[number];
export type PresetName = (typeof PRESET_NAMES)[number];
export type Background = (typeof BACKGROUNDS)[number];
export type Motion = (typeof MOTIONS)[number];
export type Mood = (typeof MOODS)[number];
export type Transition = (typeof TRANSITIONS)[number];
export type FontFamily = (typeof FONT_FAMILIES)[number];
export type ScreenKind = (typeof SCREEN_KINDS)[number];
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export type ActionKind = (typeof ACTION_KINDS)[number];
export type Camera = (typeof CAMERAS)[number];
export type SceneType = (typeof SCENE_TYPES)[number];

export const FontFamilySchema = z.enum(FONT_FAMILIES);
export const IconNameSchema = z.enum(ICONS);
export const TransitionSchema = z.enum(TRANSITIONS);

// ---------------------------------------------------------------- screen + action

export const ScreenItemSchema = z.strictObject({
  id: z.string().min(1).describe("Short slug, unique in this screen, e.g. \"aws\". Used by anchors item:<id>."),
  label: z.string().min(1).describe("Row label, card title or chat message text."),
  value: z.string().nullable().describe("Right-hand value (amount, owner, time) or null."),
  status: z.enum(ITEM_STATUSES).describe("Colour cue: good = green, warn = amber, accent = brand accent."),
});

export const ScreenSchema = z.strictObject({
  kind: z.enum(SCREEN_KINDS),
  appName: z.string().min(1).describe("The product name shown in the window chrome."),
  title: z.string().min(1).describe("Page or view title."),
  nav: z.array(z.string().min(1)).max(6).nullable().describe("Sidebar items, max 6, or null for no sidebar."),
  items: z.array(ScreenItemSchema).min(2).max(8).describe("2-8 rows, cards or messages."),
  chart: z.array(z.number()).min(4).max(12).nullable().describe("4-12 data points for analytics/dashboard, else null."),
  primary: z.string().nullable().describe("Primary button label (anchor \"primary\"), or null."),
});

export const ActionSchema = z.strictObject({
  kind: z.enum(ACTION_KINDS),
  target: z.string().min(1).describe("Anchor: primary | search | nav:<i> | item:<id>."),
  text: z.string().nullable().describe("Text to type (type), callout label (highlight), else null."),
  beat: z.int().min(0).max(16).describe("Scene-local beat the action lands on. Strictly increasing."),
});

// ---------------------------------------------------------------- scene props

export const HookPropsSchema = z.strictObject({
  lines: z.array(z.string().min(1)).min(1).max(3).describe("1-3 short lines revealed word by word."),
  style: z.enum(["words", "stat"]),
  stat: z
    .strictObject({
      value: z.string().min(1).describe("Big figure as text, e.g. \"9 days\" or \"31%\"."),
      label: z.string().min(1),
    })
    .nullable()
    .describe("Required when style is stat, else null."),
});

export const ProblemPropsSchema = z.strictObject({
  headline: z.string().min(1),
  pains: z.array(z.string().min(1)).min(2).max(4).describe("2-4 pain points shown as stacked cards/notifications."),
});

export const LogoRevealPropsSchema = z.strictObject({
  tagline: z.string().nullable(),
});

export const PromptPropsSchema = z.strictObject({
  label: z.string().nullable().describe("Small label above the composer, e.g. \"Ask Ledgerly\"."),
  text: z.string().min(1).describe("The prompt typed into the composer."),
  submit: z.string().min(1).describe("Submit button label, e.g. \"Run\"."),
});

export const AgentWorkingPropsSchema = z.strictObject({
  title: z.string().min(1),
  steps: z.array(z.string().min(1)).min(3).max(5).describe("3-5 steps that tick through in order."),
});

export const UiShowcasePropsSchema = z.strictObject({
  headline: z.string().nullable(),
  screen: ScreenSchema,
  camera: z.enum(CAMERAS),
});

export const FeatureDemoPropsSchema = z.strictObject({
  headline: z.string().min(1),
  screen: ScreenSchema,
  actions: z.array(ActionSchema).min(1).max(4),
  zoom: z.string().nullable().describe("Anchor to zoom-punch into on its action, or null."),
});

export const FeatureGridPropsSchema = z.strictObject({
  headline: z.string().nullable(),
  items: z
    .array(
      z.strictObject({
        icon: IconNameSchema,
        title: z.string().min(1),
        body: z.string().min(1),
      }),
    )
    .min(3)
    .max(4),
});

export const StatPropsSchema = z.strictObject({
  value: z.number().describe("Final number the counter rolls up to."),
  decimals: z.int().min(0).max(2),
  prefix: z.string().nullable().describe("e.g. \"$\" or \"+\", or null."),
  suffix: z.string().nullable().describe("e.g. \"%\", \"x\", \" hrs\", or null."),
  label: z.string().min(1),
});

export const TaglinePropsSchema = z.strictObject({
  text: z.string().min(1),
  emphasis: z.string().nullable().describe("A word or short phrase that appears in text, set in the accent colour."),
});

export const CtaPropsSchema = z.strictObject({
  headline: z.string().min(1),
  button: z.string().min(1),
  url: z.string().nullable(),
});

export const LogoOutroPropsSchema = z.strictObject({
  url: z.string().nullable(),
});

// ---------------------------------------------------------------- scenes

const sceneBase = {
  id: z.string().min(1).describe("Unique scene id: s1, s2, ..."),
  beats: z.int().min(4).max(16).describe("Length in beats (scene frames = beats * framesPerBeat)."),
  transition: TransitionSchema.describe("Entry effect of this scene over its first ~10 frames."),
  vo: z.string().nullable().describe("Voiceover line for this scene, or null. Must fit the scene length."),
};

export const HookSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("hook"), props: HookPropsSchema });
export const ProblemSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("problem"), props: ProblemPropsSchema });
export const LogoRevealSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("logo-reveal"), props: LogoRevealPropsSchema });
export const PromptSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("prompt"), props: PromptPropsSchema });
export const AgentWorkingSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("agent-working"), props: AgentWorkingPropsSchema });
export const UiShowcaseSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("ui-showcase"), props: UiShowcasePropsSchema });
export const FeatureDemoSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("feature-demo"), props: FeatureDemoPropsSchema });
export const FeatureGridSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("feature-grid"), props: FeatureGridPropsSchema });
export const StatSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("stat"), props: StatPropsSchema });
export const TaglineSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("tagline"), props: TaglinePropsSchema });
export const CtaSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("cta"), props: CtaPropsSchema });
export const LogoOutroSceneSchema = z.strictObject({ ...sceneBase, type: z.literal("logo-outro"), props: LogoOutroPropsSchema });

export const SceneSchema = z.discriminatedUnion("type", [
  HookSceneSchema,
  ProblemSceneSchema,
  LogoRevealSceneSchema,
  PromptSceneSchema,
  AgentWorkingSceneSchema,
  UiShowcaseSceneSchema,
  FeatureDemoSceneSchema,
  FeatureGridSceneSchema,
  StatSceneSchema,
  TaglineSceneSchema,
  CtaSceneSchema,
  LogoOutroSceneSchema,
]);

// ---------------------------------------------------------------- video spec

export const PaletteSchema = z.strictObject({
  bg: Hex.describe("Background"),
  surface: Hex.describe("Cards, windows, panels"),
  ink: Hex.describe("Primary text; contrast vs bg >= 7:1"),
  muted: Hex.describe("Secondary text"),
  accent: Hex.describe("The single brand accent; contrast vs bg >= 3:1"),
  accent2: Hex.nullable().describe("Optional second stop for accent gradients, same hue family, or null"),
});

export const VideoSpecSchema = z.strictObject({
  version: z.literal(1),
  meta: z.strictObject({
    title: z.string().min(1),
    template: z.enum(TEMPLATES),
    concept: z.string().min(1).describe("One paragraph: the story idea."),
    language: z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "must be a BCP-47 tag like en or en-US"),
    aspect: z.enum(ASPECTS),
    resolution: z.enum(RESOLUTIONS),
    notes: z
      .string()
      .nullable()
      .describe("Director's notes for the user: assumptions, shortened lines, change note. Never rendered."),
  }),
  brand: z.strictObject({
    name: z.string().min(1).describe("Product name shown on screen."),
    tagline: z.string().nullable(),
    url: z.string().nullable().describe("Display text only, e.g. ledgerly.app"),
    logoAssetUrl: z.string().nullable().describe("Uploaded logo URL; null => generated wordmark."),
    palette: PaletteSchema,
    fontDisplay: FontFamilySchema,
    fontText: FontFamilySchema,
  }),
  style: z.strictObject({
    preset: z.enum(PRESET_NAMES),
    background: z.enum(BACKGROUNDS),
    motion: z.enum(MOTIONS),
    grain: z.boolean(),
    captions: z.boolean().describe("Burn VO lines as captions."),
  }),
  music: z.strictObject({
    bpm: z.int().min(90).max(128),
    mood: z.enum(MOODS),
    dropSceneId: z.string().nullable().describe("Scene whose first frame carries the music drop (usually logo-reveal)."),
  }),
  voiceover: z.strictObject({
    mode: z.enum(VO_MODES),
    audioUrl: z.string().nullable(),
    provider: z.enum(["sarvam"]).nullable(),
    voice: z.string().nullable(),
  }),
  scenes: z.array(SceneSchema).min(1).max(20).describe("6-14 scenes played back to back."),
});

// ---------------------------------------------------------------- types

export type VideoSpec = z.infer<typeof VideoSpecSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type SceneOf<T extends SceneType> = Extract<Scene, { type: T }>;
export type Screen = z.infer<typeof ScreenSchema>;
export type ScreenItem = z.infer<typeof ScreenItemSchema>;
export type Action = z.infer<typeof ActionSchema>;
export type Palette = z.infer<typeof PaletteSchema>;

export type HookProps = z.infer<typeof HookPropsSchema>;
export type ProblemProps = z.infer<typeof ProblemPropsSchema>;
export type LogoRevealProps = z.infer<typeof LogoRevealPropsSchema>;
export type PromptProps = z.infer<typeof PromptPropsSchema>;
export type AgentWorkingProps = z.infer<typeof AgentWorkingPropsSchema>;
export type UiShowcaseProps = z.infer<typeof UiShowcasePropsSchema>;
export type FeatureDemoProps = z.infer<typeof FeatureDemoPropsSchema>;
export type FeatureGridProps = z.infer<typeof FeatureGridPropsSchema>;
export type StatProps = z.infer<typeof StatPropsSchema>;
export type TaglineProps = z.infer<typeof TaglinePropsSchema>;
export type CtaProps = z.infer<typeof CtaPropsSchema>;
export type LogoOutroProps = z.infer<typeof LogoOutroPropsSchema>;

// ---------------------------------------------------------------- anchors

/** Screen kinds that render a search / input field (anchor "search"). The editor has none. */
export const SEARCH_KINDS: readonly ScreenKind[] = ["dashboard", "table", "chat", "kanban", "analytics"];

/** All anchors a screen exposes: primary (if set), search (kinds with an input), nav:<i> (if nav set), item:<id>. */
export function screenAnchors(screen: Screen): string[] {
  const out: string[] = [];
  if (screen.primary !== null) out.push("primary");
  if (SEARCH_KINDS.includes(screen.kind)) out.push("search");
  (screen.nav ?? []).forEach((_, i) => out.push(`nav:${i}`));
  for (const item of screen.items) out.push(`item:${item.id}`);
  return out;
}

export function anchorExists(screen: Screen, anchor: string): boolean {
  return screenAnchors(screen).includes(anchor);
}

// ---------------------------------------------------------------- parse helpers

export type ParseResult =
  | { ok: true; spec: VideoSpec; errors: [] }
  | { ok: false; spec: null; errors: string[] };

/** Format zod issues as "path: message" strings. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length ? issue.path.map(String).join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}

/** Strict parse (no defaults). Use validateSpec() for normalise + parse + lint. */
export function parseSpec(input: unknown): ParseResult {
  const r = VideoSpecSchema.safeParse(input);
  if (r.success) return { ok: true, spec: r.data, errors: [] };
  return { ok: false, spec: null, errors: formatIssues(r.error) };
}
