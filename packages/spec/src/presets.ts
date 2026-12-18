/**
 * Style presets. Each preset fixes the look that blocks render with: palette defaults
 * (the brand overrides accent and anything else it sets), a 4-size type scale, background,
 * motion feel, music mood and default aspect.
 *
 * Type sizes are fractions of the frame's SHORT side (= frame height in 16:9 and 1:1,
 * frame width in 9:16), so the same scale fits every aspect. Use typeScalePx().
 */
import type { Aspect, Background, FontFamily, Mood, Motion, Palette, PresetName } from "./spec.js";

export interface TypeStyle {
  /** Font size as a fraction of the frame's short side. */
  size: number;
  weight: number;
  /** Letter spacing in em. */
  tracking: number;
  lineHeight: number;
}

/** Exactly four sizes. Blocks never use any other size. */
export interface TypeScale {
  /** Hook words, taglines, stat numbers, logo name. */
  display: TypeStyle;
  /** Scene headlines, CTA headline. */
  title: TypeStyle;
  /** Card titles, steps, prompt text, UI body. */
  body: TypeStyle;
  /** Labels, captions, chips, small UI text. */
  label: TypeStyle;
}

export interface SpringConfig {
  damping: number;
  stiffness: number;
  mass: number;
}

export interface Preset {
  name: PresetName;
  description: string;
  palette: Palette;
  fontDisplay: FontFamily;
  fontText: FontFamily;
  type: TypeScale;
  background: Background;
  grain: boolean;
  motion: Motion;
  /** Spring used for entrances (Remotion spring() config). */
  spring: SpringConfig;
  /** Corner radius as a fraction of the short side. */
  radius: number;
  shadow: "none" | "soft" | "glow";
  mood: Mood;
  aspect: Aspect;
}

export const SPRINGS: Record<Motion, SpringConfig> = {
  calm: { damping: 200, stiffness: 120, mass: 1 },
  punchy: { damping: 16, stiffness: 180, mass: 0.8 },
};

export const PRESETS: Record<PresetName, Preset> = {
  "keynote-dark": {
    name: "keynote-dark",
    description: "The benchmark. Near-black stage, white type, one bright accent, slow spotlight glow. Calm, confident, keynote energy.",
    palette: { bg: "#0A0A0C", surface: "#16161A", ink: "#F5F5F7", muted: "#8E8E96", accent: "#7C6CFF", accent2: null },
    fontDisplay: "Inter Tight",
    fontText: "Inter",
    type: {
      display: { size: 0.12, weight: 700, tracking: -0.045, lineHeight: 1.0 },
      title: { size: 0.062, weight: 600, tracking: -0.03, lineHeight: 1.1 },
      body: { size: 0.034, weight: 500, tracking: -0.01, lineHeight: 1.4 },
      label: { size: 0.019, weight: 500, tracking: 0, lineHeight: 1.35 },
    },
    background: "spotlight",
    grain: true,
    motion: "calm",
    spring: SPRINGS.calm,
    radius: 0.018,
    shadow: "glow",
    mood: "driving",
    aspect: "16:9",
  },
  "minimal-light": {
    name: "minimal-light",
    description: "Off-white paper, ink type, soft shadows, lots of air. Precise and editorial, for productivity and B2B tools.",
    palette: { bg: "#FAFAF7", surface: "#FFFFFF", ink: "#111114", muted: "#62626B", accent: "#4F46E5", accent2: null },
    fontDisplay: "Geist",
    fontText: "Inter",
    type: {
      display: { size: 0.11, weight: 600, tracking: -0.04, lineHeight: 1.02 },
      title: { size: 0.058, weight: 600, tracking: -0.028, lineHeight: 1.12 },
      body: { size: 0.032, weight: 500, tracking: -0.01, lineHeight: 1.42 },
      label: { size: 0.018, weight: 500, tracking: 0, lineHeight: 1.35 },
    },
    background: "solid",
    grain: false,
    motion: "calm",
    spring: SPRINGS.calm,
    radius: 0.016,
    shadow: "soft",
    mood: "minimal",
    aspect: "16:9",
  },
  playful: {
    name: "playful",
    description: "Deep saturated backdrop, rounded cards, bright accent, bouncier springs. For consumer and creator apps.",
    palette: { bg: "#1B1036", surface: "#2A1B55", ink: "#FFFFFF", muted: "#B9AEE0", accent: "#FFD23F", accent2: "#FFB224" },
    fontDisplay: "Figtree",
    fontText: "Figtree",
    type: {
      display: { size: 0.125, weight: 800, tracking: -0.035, lineHeight: 1.0 },
      title: { size: 0.066, weight: 700, tracking: -0.025, lineHeight: 1.1 },
      body: { size: 0.037, weight: 600, tracking: -0.005, lineHeight: 1.38 },
      label: { size: 0.021, weight: 600, tracking: 0, lineHeight: 1.3 },
    },
    background: "mesh",
    grain: false,
    motion: "punchy",
    spring: { damping: 11, stiffness: 190, mass: 0.8 },
    radius: 0.032,
    shadow: "soft",
    mood: "uplifting",
    aspect: "1:1",
  },
  "social-reel": {
    name: "social-reel",
    description: "Dark, larger type, punchy cuts, made for 9:16 feeds watched without sound (turn captions on).",
    palette: { bg: "#08080A", surface: "#141418", ink: "#FFFFFF", muted: "#9A9AA3", accent: "#FF5C39", accent2: null },
    fontDisplay: "Inter Tight",
    fontText: "Inter",
    type: {
      display: { size: 0.135, weight: 700, tracking: -0.045, lineHeight: 1.0 },
      title: { size: 0.074, weight: 700, tracking: -0.03, lineHeight: 1.08 },
      body: { size: 0.042, weight: 500, tracking: -0.01, lineHeight: 1.36 },
      label: { size: 0.025, weight: 500, tracking: 0, lineHeight: 1.3 },
    },
    background: "spotlight",
    grain: true,
    motion: "punchy",
    spring: SPRINGS.punchy,
    radius: 0.024,
    shadow: "glow",
    mood: "driving",
    aspect: "9:16",
  },
};

export interface TypeStylePx extends TypeStyle {
  /** Font size in pixels for the given frame. */
  px: number;
}

/** Resolve a preset's type scale to pixels for a frame size. */
export function typeScalePx(
  preset: PresetName | Preset,
  width: number,
  height: number,
): Record<keyof TypeScale, TypeStylePx> {
  const p = typeof preset === "string" ? PRESETS[preset] : preset;
  const short = Math.min(width, height);
  const out = {} as Record<keyof TypeScale, TypeStylePx>;
  for (const key of ["display", "title", "body", "label"] as const) {
    out[key] = { ...p.type[key], px: Math.round(p.type[key].size * short) };
  }
  return out;
}
