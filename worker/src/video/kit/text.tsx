/** Type blocks: WordReveal (word-by-word mask rise + blur) and Counter (eased roll-up). */
import React from "react";
import { alpha } from "../core/color";
import { ease, entranceFrom, ramp } from "../core/motion";
import { balancedWidth, lineCount, measureText } from "../core/measure";
import { measureStyle, typeStyle, useTheme, type TypeRole } from "../core/theme";

export interface RevealWord {
  text: string;
  /** Frame the word starts to rise (from a schedule). */
  frame: number;
  /** Line index: words with different lines break onto separate rows. */
  line?: number;
  color?: string;
  /** Accent emphasis sweep frame, or undefined. */
  emphasisAt?: number;
}

/**
 * Words rise out of a mask while sharpening from blur. Hidden words keep their space,
 * so the finished line sits exactly where it ends up (no reflow while revealing).
 */
export const WordReveal: React.FC<{
  words: RevealWord[];
  frame: number;
  role: TypeRole;
  color?: string;
  align?: "left" | "center";
  maxWidth?: number;
  /** Frames a word takes to settle. */
  duration?: number;
  /** Extra scale for pathological long words (<= 1). */
  fit?: number;
  weight?: number;
  lineGap?: number;
  style?: React.CSSProperties;
}> = ({ words, frame, role, color, align = "center", maxWidth, duration = 14, fit = 1, weight, lineGap = 0, style }) => {
  const th = useTheme();
  const t = th.type[role];
  const px = t.px * fit;
  const lines: RevealWord[][] = [];
  for (const w of words) {
    const li = w.line ?? 0;
    (lines[li] ??= []).push(w);
  }
  return (
    <div
      style={{
        ...typeStyle(th, role, { fontSize: px, fontWeight: weight ?? t.weight, color: color ?? th.c.ink }),
        textAlign: align,
        maxWidth,
        display: "flex",
        flexDirection: "column",
        alignItems: align === "center" ? "center" : "flex-start",
        gap: lineGap,
        ...style,
      }}
    >
      {lines.map((ws, li) => {
        // Balance wrapped lines: narrow each line to the smallest width that still gives the same
        // number of rows, so rows come out even instead of leaving an orphan word.
        let rowMax: number | undefined = maxWidth;
        if (maxWidth) {
          const ms = measureStyle(th, role, weight);
          const unscaled = maxWidth / fit;
          // +8%: the flex column gap is a little wider than a space, and the width table is an
          // estimate; a row that comes out one word short would leave an orphan.
          rowMax = Math.min(maxWidth, balancedWidth(ws.map((w) => w.text).join(" "), unscaled, ms) * fit * 1.08);
        }
        return (
        <div
          key={li}
          style={{
            maxWidth: rowMax,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: align === "center" ? "center" : "flex-start",
            columnGap: `${0.26 + Math.max(0, -t.tracking)}em`,
          }}
        >
          {ws.map((w, i) => {
            const p = ramp(frame, [w.frame, w.frame + duration], [entranceFrom(w.frame), 1], ease.out);
            const emph = w.emphasisAt !== undefined ? ramp(frame, [w.emphasisAt, w.emphasisAt + 10], [0, 1], ease.inOut) : 0;
            const base = w.color ?? color ?? th.c.ink;
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  // The mask only matters while the word rises; once it has landed, let the
                  // emphasis glow spill past the word box instead of being cut into a rectangle.
                  overflow: p < 1 ? "hidden" : "visible",
                  verticalAlign: "top",
                  padding: "0.06em 0.04em 0.16em",
                  margin: "-0.06em -0.04em -0.16em",
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    whiteSpace: "pre",
                    transform: `translateY(${(1 - p) * 108}%)`,
                    filter: p < 0.98 ? `blur(${(1 - p) * 10 * th.s}px)` : undefined,
                    opacity: Math.min(1, p * 1.5),
                    ...(emph > 0
                      ? {
                          backgroundImage: `linear-gradient(90deg, ${th.c.accent} 0%, ${th.c.accent2} ${emph * 100}%, ${base} ${emph * 100 + 0.01}%, ${base} 100%)`,
                          WebkitBackgroundClip: "text",
                          backgroundClip: "text",
                          color: "transparent",
                          textShadow: emph >= 1 ? `0 0 ${40 * th.s}px ${alpha(th.c.accent, 0.25)}` : undefined,
                        }
                      : { color: base }),
                  }}
                >
                  {w.text}
                </span>
              </span>
            );
          })}
        </div>
        );
      })}
    </div>
  );
};

/** A single line of text that rises in at `at` (mask + blur). */
export const RiseText: React.FC<{
  frame: number;
  at: number;
  role: TypeRole;
  children: React.ReactNode;
  color?: string;
  weight?: number;
  duration?: number;
  align?: "left" | "center" | "right";
  maxWidth?: number;
  clamp?: number;
  /** Plain text of `children`, for balancing wrapped title/display lines (strings are used as-is). */
  text?: string;
  style?: React.CSSProperties;
}> = ({ frame, at, role, children, color, weight, duration = 16, align = "left", maxWidth, clamp, text, style }) => {
  const th = useTheme();
  const p = ramp(frame, [at, at + duration], [entranceFrom(at), 1], ease.out);
  // Display type wraps into even rows (CSS text-wrap: balance does not apply under a line clamp).
  let innerMax: number | undefined;
  const src = text ?? (typeof children === "string" ? children : null);
  if (maxWidth && src && (role === "title" || role === "display")) {
    const ms = measureStyle(th, role, weight);
    if (!clamp || lineCount(src, maxWidth, ms) <= clamp) {
      const w = balancedWidth(src, maxWidth, ms) * 1.05; // headroom for the width estimate
      if (w < maxWidth) innerMax = w;
    }
  }
  return (
    <div style={{ overflow: "hidden", padding: "0.08em 0 0.18em", margin: "-0.08em 0 -0.18em", maxWidth, ...style }}>
      <div
        style={{
          ...typeStyle(th, role, { color: color ?? th.c.ink, fontWeight: weight ?? th.type[role].weight }),
          textAlign: align,
          ...(innerMax !== undefined
            ? { maxWidth: innerMax, marginLeft: align === "left" ? 0 : "auto", marginRight: align === "right" ? 0 : "auto" }
            : null),
          transform: `translateY(${(1 - p) * 70}%)`,
          opacity: Math.min(1, p * 1.5),
          filter: p < 0.98 ? `blur(${(1 - p) * 8 * th.s}px)` : undefined,
          ...(clamp
            ? { display: "-webkit-box", WebkitLineClamp: clamp, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }
            : null),
        }}
      >
        {children}
      </div>
    </div>
  );
};

/**
 * Counter: shows `current` while reserving the width of `final`, so the figure never shifts.
 */
export const Counter: React.FC<{
  current: string;
  final: string;
  role: TypeRole;
  color?: string;
  weight?: number;
  fit?: number;
  style?: React.CSSProperties;
}> = ({ current, final, role, color, weight, fit = 1, style }) => {
  const th = useTheme();
  const t = th.type[role];
  return (
    <div
      style={{
        position: "relative",
        display: "inline-block",
        ...typeStyle(th, role, { fontSize: t.px * fit, fontWeight: weight ?? t.weight, color: color ?? th.c.ink, lineHeight: 1 }),
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      <span style={{ visibility: "hidden" }}>{final}</span>
      <span style={{ position: "absolute", inset: 0, textAlign: "center" }}>{current}</span>
    </div>
  );
};
