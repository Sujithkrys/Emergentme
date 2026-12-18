/** Small UI primitives: Button, Chip, Spinner, Check, StatusIcon, Avatar, Card, Dot. */
import React from "react";
import type { ScreenItem } from "@mintframe/spec";
import { alpha, mix } from "../core/color";
import { ease, ramp } from "../core/motion";
import { typeStyle, useTheme, type TypeRole } from "../core/theme";
import { Icon, type UiIconName } from "./icons";

export const Card: React.FC<{
  style?: React.CSSProperties;
  children?: React.ReactNode;
  radius?: number;
  lifted?: boolean;
  tint?: string;
}> = ({ style, children, radius, lifted, tint }) => {
  const th = useTheme();
  return (
    <div
      style={{
        position: "absolute",
        background: tint ?? th.c.surface,
        border: `1px solid ${th.c.line}`,
        borderRadius: radius ?? th.radius,
        boxShadow: lifted ? th.shadow.lift : th.shadow.card,
        overflow: "hidden",
        boxSizing: "border-box",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Pill button. `press` 0..1 squashes it; `glow` 0..1 adds an accent bloom (after a click). */
export const Button: React.FC<{
  label: string;
  role?: TypeRole;
  variant?: "accent" | "ghost" | "ink";
  press?: number;
  glow?: number;
  height?: number;
  icon?: UiIconName;
  done?: number;
  style?: React.CSSProperties;
}> = ({ label, role = "label", variant = "accent", press = 0, glow = 0, height, icon, done = 0, style }) => {
  const th = useTheme();
  const t = th.type[role];
  const h = height ?? Math.round(t.px * 2.3);
  const bg = variant === "accent" ? th.c.accent : variant === "ink" ? th.c.ink : "transparent";
  const fg = variant === "accent" ? th.c.accentInk : variant === "ink" ? th.c.bg : th.c.ink;
  return (
    <div
      style={{
        height: h,
        padding: `0 ${h * 0.5}px`,
        borderRadius: h / 2,
        background: variant === "accent" ? `linear-gradient(180deg, ${mix(bg, "#FFFFFF", 0.12)}, ${bg})` : bg,
        border: variant === "ghost" ? `1px solid ${th.c.lineStrong}` : "none",
        color: fg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: h * 0.22,
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        transform: `scale(${1 - press * 0.07})`,
        boxShadow:
          variant === "accent"
            ? `0 1px 0 ${alpha("#FFFFFF", 0.25)} inset, 0 ${6 * th.s}px ${18 * th.s}px ${alpha(th.c.accent, 0.28 + glow * 0.3)}, 0 0 ${glow * 60 * th.s}px ${alpha(th.c.accent, glow * 0.6)}`
            : undefined,
        ...typeStyle(th, role, { fontWeight: Math.max(600, t.weight), letterSpacing: "-0.01em", lineHeight: 1 }),
        ...style,
      }}
    >
      {done > 0 ? (
        <span style={{ display: "inline-flex", width: t.px * done, overflow: "hidden", transition: "none" }}>
          <Icon name="check" size={t.px} color={fg} stroke={2.6} draw={done} />
        </span>
      ) : icon ? (
        <Icon name={icon} size={t.px} color={fg} stroke={2.2} />
      ) : null}
      {label}
    </div>
  );
};

export const Chip: React.FC<{
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "solid";
  icon?: UiIconName;
  style?: React.CSSProperties;
}> = ({ children, tone = "neutral", icon, style }) => {
  const th = useTheme();
  const t = th.type.label;
  const bg = tone === "solid" ? th.c.accent : tone === "accent" ? th.c.accentSoft : th.c.surface2;
  const fg = tone === "solid" ? th.c.accentInk : tone === "accent" ? (th.dark ? mix(th.c.accent, "#FFFFFF", 0.35) : mix(th.c.accent, "#000000", 0.2)) : th.c.ink2;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: t.px * 0.45,
        height: t.px * 2,
        padding: `0 ${t.px * 0.8}px`,
        borderRadius: t.px,
        background: bg,
        border: tone === "solid" ? "none" : `1px solid ${tone === "accent" ? alpha(th.c.accent, 0.3) : th.c.line}`,
        color: fg,
        whiteSpace: "nowrap",
        boxSizing: "border-box",
        ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1 }),
        ...style,
      }}
    >
      {icon ? <Icon name={icon} size={t.px * 0.95} color={fg} stroke={2.2} /> : null}
      {children}
    </div>
  );
};

export const Spinner: React.FC<{ size: number; frame: number; color?: string; track?: string }> = ({ size, frame, color, track }) => {
  const th = useTheme();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${frame * 14}deg)`, flexShrink: 0, display: "block" }}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={track ?? th.c.lineStrong} strokeWidth="2.6" />
      <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke={color ?? th.c.accent} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
};

/** Check badge that pops in at `at` (scale spring + stroke draw). */
export const Check: React.FC<{ size: number; frame: number; at: number; color?: string }> = ({ size, frame, at, color }) => {
  const th = useTheme();
  const col = color ?? th.c.accent;
  const p = ramp(frame, [at, at + 8], [0, 1], ease.outBack);
  const draw = ramp(frame, [at + 2, at + 10], [0, 1], ease.out);
  const ring = ramp(frame, [at, at + 16], [0, 1], ease.out);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      {ring > 0 && ring < 1 ? (
        <div
          style={{
            position: "absolute",
            inset: -size * 0.5 * ring,
            borderRadius: "50%",
            border: `${Math.max(1, size * 0.06)}px solid ${alpha(col, 0.5 * (1 - ring))}`,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: col,
          transform: `scale(${p})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 0 ${size * 0.6}px ${alpha(col, 0.35)}`,
        }}
      >
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            fill="none"
            stroke={th.c.accentInk}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={24}
            strokeDashoffset={24 * (1 - draw)}
          />
        </svg>
      </div>
    </div>
  );
};

export const Dot: React.FC<{ color: string; size: number; glow?: boolean }> = ({ color, size, glow }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: color,
      flexShrink: 0,
      boxShadow: glow ? `0 0 ${size * 1.2}px ${color}` : undefined,
    }}
  />
);

export function statusColor(th: ReturnType<typeof useTheme>, status: ScreenItem["status"]): string {
  return status === "good" ? th.c.good : status === "warn" ? th.c.warn : status === "accent" ? th.c.accent : th.c.muted;
}

/** Status cue as an icon: good = check, warn = alert, accent = filled accent dot, neutral = hollow dot. */
export const StatusIcon: React.FC<{ status: ScreenItem["status"]; size: number }> = ({ status, size }) => {
  const th = useTheme();
  if (status === "good") return <Icon name="checkCircle" size={size} color={th.c.good} stroke={2.2} />;
  if (status === "warn") return <Icon name="alert" size={size} color={th.c.warn} stroke={2.2} />;
  if (status === "accent")
    return (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Dot color={th.c.accent} size={size * 0.5} glow />
      </div>
    );
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <div style={{ width: size * 0.42, height: size * 0.42, borderRadius: "50%", border: `${Math.max(1.5, size * 0.09)}px solid ${th.c.muted}` }} />
    </div>
  );
};

/** Initials avatar with a calm, deterministic hue (no real faces). */
export const Avatar: React.FC<{ name: string; size: number; accent?: boolean }> = ({ name, size, accent }) => {
  const th = useTheme();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  const initials =
    name
      .replace(/[^\p{L}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0]!.toUpperCase())
      .join("")
      .slice(0, 2) || "·";
  const bg = accent
    ? `linear-gradient(135deg, ${th.c.accent2}, ${th.c.accent})`
    : th.dark
      ? `linear-gradient(135deg, hsl(${h} 22% 34%), hsl(${(h + 30) % 360} 20% 24%))`
      : `linear-gradient(135deg, hsl(${h} 30% 86%), hsl(${(h + 30) % 360} 26% 78%))`;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        flexShrink: 0,
        background: bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: accent ? th.c.accentInk : th.dark ? "#FFFFFF" : "#1A1A22",
        fontFamily: th.fontText,
        fontWeight: 600,
        // Always the label size (one of the four type sizes); avatars are sized >= 2x label.
        fontSize: th.type.label.px,
        letterSpacing: "-0.01em",
      }}
    >
      {initials}
    </div>
  );
};
