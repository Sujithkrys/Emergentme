/** Shared scene plumbing: film context, scene props, headline block and area helpers. */
import React, { createContext, useContext } from "react";
import { AbsoluteFill } from "remotion";
import type { SceneOf, SceneType, ScheduleOf, Timeline, VideoSpec } from "@mintframe/spec";
import { lineCount } from "../core/measure";
import { ease, ramp } from "../core/motion";
import type { Layout, Rect } from "../core/layout";
import { measureStyle, type Theme } from "../core/theme";
import { RiseText } from "../kit/text";

export interface Film {
  spec: VideoSpec;
  timeline: Timeline;
  theme: Theme;
  layout: Layout;
  fpb: number;
}

export const FilmContext = createContext<Film | null>(null);

export function useFilm(): Film {
  const f = useContext(FilmContext);
  if (!f) throw new Error("useFilm outside FilmContext");
  return f;
}

export interface SceneProps<T extends SceneType> {
  scene: SceneOf<T>;
  sched: ScheduleOf<T>;
}

/** Height a centred headline needs (title role, up to 2 lines). */
export function headlineHeight(th: Theme, text: string, width: number): { h: number; lines: number } {
  const t = th.type.title;
  const lines = Math.min(2, lineCount(text, width, measureStyle(th, "title")));
  return { h: lines * t.px * t.lineHeight, lines };
}

/** Centred scene headline that rises in at `at`. */
export const Headline: React.FC<{ text: string; frame: number; at: number; rect: Rect; align?: "center" | "left"; color?: string }> = ({
  text,
  frame,
  at,
  rect,
  align = "center",
  color,
}) => (
  <div style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, display: "flex", justifyContent: align === "center" ? "center" : "flex-start" }}>
    <RiseText frame={frame} at={at} role="title" align={align} maxWidth={rect.w} clamp={2} color={color} text={text}>
      {noBreakHyphens(text)}
    </RiseText>
  </div>
);

/** Keep hyphenated words whole ("drop-off" never breaks as "drop- / off"). */
export function noBreakHyphens(text: string): React.ReactNode {
  if (!text.includes("-")) return text;
  return text.split(/(\S*-\S*)/).map((part, i) =>
    part.includes("-") ? (
      <span key={i} style={{ whiteSpace: "nowrap" }}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** Split content into a headline band and the area below it. */
export function headlineSplit(th: Theme, layout: Layout, text: string | null, gap?: number): { head: Rect | null; area: Rect } {
  const c = layout.content;
  if (!text) return { head: null, area: c };
  const maxW = layout.orientation === "landscape" ? c.w * 0.8 : c.w;
  const { h } = headlineHeight(th, text, maxW);
  const g = gap ?? th.sp(layout.orientation === "portrait" ? 5 : 4.5);
  const head = { x: c.x + (c.w - maxW) / 2, y: c.y, w: maxW, h };
  return { head, area: { x: c.x, y: c.y + h + g, w: c.w, h: c.h - h - g } };
}

/**
 * A slow camera push with a slight upward drift over the whole scene, so composed holds never sit
 * frozen ("nothing sits still"). About 3.5% scale and 0.6% of the short side of travel.
 */
export const SlowPush: React.FC<{ frame: number; duration: number; amount?: number; children: React.ReactNode }> = ({
  frame,
  duration,
  amount = 0.035,
  children,
}) => {
  const { layout } = useFilm();
  const p = ramp(frame, [0, duration], [0, 1], ease.linear);
  const ty = (0.5 - p) * 0.006 * layout.short;
  return (
    <AbsoluteFill style={{ transform: `translateY(${ty}px) scale(${1 + amount * p})`, transformOrigin: `${layout.cx}px ${layout.cy}px` }}>
      {children}
    </AbsoluteFill>
  );
};
