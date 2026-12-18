/**
 * Theme: the spec's preset + brand palette resolved for one frame size.
 * Exactly four type sizes (display, title, body, label) from the preset's scale,
 * relative to the frame's short side, so 16:9, 9:16 and 1:1 all work.
 */
import { createContext, useContext, type CSSProperties } from "react";
import { PRESETS, SPRINGS, typeScalePx, type Preset, type SpringConfig, type VideoSpec } from "@mintframe/spec";
import { alpha, luminance, mix, onColor, shiftHue } from "./color";
import { fontStack, snapWeight } from "./fonts";

export type TypeRole = "display" | "title" | "body" | "label";

export interface TypeToken {
  px: number;
  weight: number;
  /** em */
  tracking: number;
  lineHeight: number;
  family: string;
  /** CSS font-family stack */
  stack: string;
}

export interface Theme {
  preset: Preset;
  dark: boolean;
  width: number;
  height: number;
  /** Scale vs a 1080 short side. Multiply design pixels by this. */
  s: number;
  /** Spacing on an 8px grid, scaled to the frame. */
  sp: (n: number) => number;
  type: Record<TypeRole, TypeToken>;
  radius: number;
  spring: SpringConfig;
  punchy: boolean;
  fontDisplay: string;
  fontText: string;
  c: {
    bg: string;
    surface: string;
    surface2: string;
    surface3: string;
    ink: string;
    ink2: string;
    muted: string;
    line: string;
    lineStrong: string;
    accent: string;
    accent2: string;
    accentInk: string;
    accentSoft: string;
    accentLine: string;
    good: string;
    warn: string;
    goodSoft: string;
    warnSoft: string;
  };
  shadow: {
    /** Window / panel depth shadow. */
    window: string;
    /** Card resting on the stage. */
    card: string;
    /** Element lifted toward the camera. */
    lift: string;
  };
}

export function buildTheme(spec: VideoSpec, width: number, height: number): Theme {
  const preset = PRESETS[spec.style.preset];
  const p = spec.brand.palette;
  const short = Math.min(width, height);
  const s = short / 1080;
  const dark = luminance(p.bg) < 0.35;
  const scale = typeScalePx(preset, width, height);
  const famFor = (role: TypeRole) => (role === "display" || role === "title" ? spec.brand.fontDisplay : spec.brand.fontText);
  const type = {} as Record<TypeRole, TypeToken>;
  for (const role of ["display", "title", "body", "label"] as const) {
    const t = scale[role];
    const family = famFor(role);
    type[role] = {
      px: t.px,
      weight: snapWeight(family, t.weight),
      tracking: t.tracking,
      lineHeight: t.lineHeight,
      family,
      stack: fontStack(family),
    };
  }
  const motion = spec.style.motion;
  const spring = motion === preset.motion ? preset.spring : SPRINGS[motion];
  const accent2 = p.accent2 ?? shiftHue(p.accent, dark ? -14 : 12, dark ? 0.08 : -0.06);
  const good = dark ? "#4ADE80" : "#15803D";
  const warn = dark ? "#FBBF24" : "#B45309";
  const surface2 = mix(p.surface, p.ink, dark ? 0.05 : 0.025);
  const surface3 = mix(p.surface, p.ink, dark ? 0.1 : 0.055);
  return {
    preset,
    dark,
    width,
    height,
    s,
    sp: (n: number) => n * 8 * s,
    type,
    radius: Math.round(preset.radius * short),
    spring,
    punchy: motion === "punchy",
    fontDisplay: fontStack(spec.brand.fontDisplay),
    fontText: fontStack(spec.brand.fontText),
    c: {
      bg: p.bg,
      surface: p.surface,
      surface2,
      surface3,
      ink: p.ink,
      ink2: mix(p.ink, p.bg, 0.22),
      muted: p.muted,
      line: alpha(p.ink, dark ? 0.09 : 0.09),
      lineStrong: alpha(p.ink, dark ? 0.16 : 0.15),
      accent: p.accent,
      accent2,
      accentInk: onColor(p.accent),
      accentSoft: alpha(p.accent, dark ? 0.16 : 0.1),
      accentLine: alpha(p.accent, dark ? 0.55 : 0.5),
      good,
      warn,
      goodSoft: alpha(good, dark ? 0.14 : 0.1),
      warnSoft: alpha(warn, dark ? 0.16 : 0.1),
    },
    shadow: dark
      ? {
          window: `0 1px 0 ${alpha("#FFFFFF", 0.07)} inset, 0 ${50 * s}px ${120 * s}px rgba(0,0,0,0.6), 0 ${10 * s}px ${30 * s}px rgba(0,0,0,0.4)`,
          card: `0 1px 0 ${alpha("#FFFFFF", 0.06)} inset, 0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.5), 0 ${4 * s}px ${12 * s}px rgba(0,0,0,0.3)`,
          lift: `0 1px 0 ${alpha("#FFFFFF", 0.1)} inset, 0 ${40 * s}px ${90 * s}px rgba(0,0,0,0.65), 0 ${12 * s}px ${28 * s}px rgba(0,0,0,0.45)`,
        }
      : {
          window: `0 ${40 * s}px ${100 * s}px ${alpha("#1A1A2E", 0.14)}, 0 ${10 * s}px ${28 * s}px ${alpha("#1A1A2E", 0.08)}, 0 0 0 1px ${alpha("#1A1A2E", 0.06)}`,
          card: `0 ${18 * s}px ${48 * s}px ${alpha("#1A1A2E", 0.1)}, 0 ${3 * s}px ${10 * s}px ${alpha("#1A1A2E", 0.06)}, 0 0 0 1px ${alpha("#1A1A2E", 0.06)}`,
          lift: `0 ${36 * s}px ${80 * s}px ${alpha("#1A1A2E", 0.18)}, 0 ${10 * s}px ${24 * s}px ${alpha("#1A1A2E", 0.1)}, 0 0 0 1px ${alpha("#1A1A2E", 0.06)}`,
        },
  };
}

/** CSS for a type role, with optional overrides (weight, colour...). */
export function typeStyle(theme: Theme, role: TypeRole, extra: CSSProperties = {}): CSSProperties {
  const t = theme.type[role];
  return {
    fontFamily: t.stack,
    fontSize: t.px,
    fontWeight: t.weight,
    letterSpacing: `${t.tracking}em`,
    lineHeight: t.lineHeight,
    ...extra,
  };
}

/** Measurement style for a role (for core/measure.ts). */
export function measureStyle(theme: Theme, role: TypeRole, weight?: number) {
  const t = theme.type[role];
  return { px: t.px, family: t.family, weight: weight ?? t.weight, tracking: t.tracking };
}

export const ThemeContext = createContext<Theme | null>(null);

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error("useTheme outside ThemeContext");
  return t;
}
