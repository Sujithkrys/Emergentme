/**
 * Brand marks. With no logo asset: a letter-mark tile (brand initial on an accent gradient) + name.
 * With logoAssetUrl: the uploaded image replaces the tile (contained in the same square), name kept.
 */
import React from "react";
import { Img } from "remotion";
import { alpha, mix } from "../core/color";
import { ease, ramp } from "../core/motion";
import { useTheme } from "../core/theme";

export function brandInitial(name: string): string {
  const ch = Array.from(name.trim()).find((c) => /[\p{L}\p{N}]/u.test(c));
  return (ch ?? "·").toUpperCase();
}

export const LetterMark: React.FC<{
  name: string;
  size: number;
  logoUrl: string | null;
  /** 0..1 sheen sweep across the tile. */
  sheen?: number;
  glow?: number;
}> = ({ name, size, logoUrl, sheen = 0, glow = 0 }) => {
  const th = useTheme();
  if (logoUrl) {
    return (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Img src={logoUrl} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
      </div>
    );
  }
  const r = size * 0.27;
  const sx = -60 + sheen * 220;
  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: r,
        flexShrink: 0,
        background: `linear-gradient(145deg, ${mix(th.c.accent2, "#FFFFFF", 0.12)} 0%, ${th.c.accent} 55%, ${mix(th.c.accent, "#000000", 0.18)} 100%)`,
        boxShadow: `0 1px 0 ${alpha("#FFFFFF", 0.4)} inset, 0 -${size * 0.04}px ${size * 0.1}px ${alpha("#000000", 0.18)} inset, 0 ${size * 0.18}px ${size * 0.45}px ${alpha(th.c.accent, 0.28 + glow * 0.35)}, 0 0 ${glow * size * 1.2}px ${alpha(th.c.accent, glow * 0.5)}`,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* the initial is a drawn glyph scaled to the tile (a logo, not running text) */}
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute", inset: 0 }}>
        <text
          x="50"
          y="50"
          dominantBaseline="central"
          textAnchor="middle"
          fontFamily={th.fontDisplay}
          fontWeight={700}
          fontSize={60}
          letterSpacing="-2"
          fill={th.c.accentInk}
        >
          {brandInitial(name)}
        </text>
      </svg>
      {sheen > 0 && sheen < 1 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(115deg, transparent ${sx}%, ${alpha("#FFFFFF", 0.55)} ${sx + 12}%, transparent ${sx + 24}%)`,
          }}
        />
      ) : null}
    </div>
  );
};

/** Horizontal light streak (bookends the logo moments). */
export const LightStreak: React.FC<{ frame: number; at: number; width: number; y: number; x: number }> = ({ frame, at, width, y, x }) => {
  const th = useTheme();
  const p = ramp(frame, [at, at + 22], [0, 1], ease.out);
  if (frame < at || p >= 1) return null;
  const a = Math.sin(Math.PI * p);
  return (
    <div
      style={{
        position: "absolute",
        left: x - (width * (0.3 + p * 0.7)) / 2,
        top: y - 2 * th.s,
        width: width * (0.3 + p * 0.7),
        height: 4 * th.s,
        borderRadius: 4 * th.s,
        background: `linear-gradient(90deg, transparent, ${alpha(th.c.accent2, 0.7 * a)} 30%, ${alpha("#FFFFFF", 0.95 * a)} 50%, ${alpha(th.c.accent2, 0.7 * a)} 70%, transparent)`,
        boxShadow: `0 0 ${30 * th.s}px ${alpha(th.c.accent, 0.6 * a)}`,
        pointerEvents: "none",
      }}
    />
  );
};

/** Static lockup: letter-mark tile (or uploaded logo) + brand name. */
export const Wordmark: React.FC<{
  name: string;
  logoUrl: string | null;
  role?: "display" | "title" | "body";
  color?: string;
}> = ({ name, logoUrl, role = "title", color }) => {
  const th = useTheme();
  const t = th.type[role];
  const size = Math.round(t.px * 1.3);
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: t.px * 0.38 }}>
      <LetterMark name={name} size={size} logoUrl={logoUrl} />
      <span
        style={{
          fontFamily: t.stack,
          fontSize: t.px,
          fontWeight: Math.max(600, t.weight),
          letterSpacing: `${t.tracking}em`,
          lineHeight: 1,
          color: color ?? th.c.ink,
          whiteSpace: "nowrap",
        }}
      >
        {name}
      </span>
    </div>
  );
};
