/**
 * Captions: when style.captions is on, each scene's vo line is shown in the lower safe zone during
 * its VO slot (timeline.voSlots), split into short phrases timed by word count.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { VoSlot } from "@mintframe/spec";
import { alpha } from "./color";
import { lineCount } from "./measure";
import { ease, ramp } from "./motion";
import { measureStyle, typeStyle, useTheme } from "./theme";
import { useLayout } from "./layout";

/** Split a line into phrases that fit two caption lines, breaking after punctuation when possible. */
export function captionChunks(text: string, fits: (s: string) => boolean): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur: string[] = [];
  for (const w of words) {
    const next = [...cur, w].join(" ");
    if (cur.length && !fits(next)) {
      out.push(cur.join(" "));
      cur = [w];
    } else cur.push(w);
    if (/[.!?;:]$/.test(w) && cur.length >= 3) {
      out.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(" "));
  return out;
}

export const Captions: React.FC<{ slots: VoSlot[]; fps: number }> = ({ slots, fps }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const layout = useLayout();
  const band = layout.captionBand;
  if (!band) return null;
  const slot = slots.find((s) => frame >= s.from && frame < s.from + s.durationInFrames);
  if (!slot) return null;
  const maxW = Math.min(band.w, layout.orientation === "landscape" ? band.w * 0.7 : band.w);
  const st = measureStyle(th, "body", 600);
  const chunks = captionChunks(slot.text, (s) => lineCount(s, maxW - th.sp(5), st) <= 2);
  const counts = chunks.map((c) => c.split(/\s+/).length);
  const total = counts.reduce((a, b) => a + b, 0);
  // Spread phrases over the estimated speaking time (never longer than the slot).
  const speak = Math.min(slot.durationInFrames, Math.max(slot.estSeconds * fps, slot.durationInFrames * 0.6));
  let acc = 0;
  const starts = counts.map((n) => {
    const s = slot.from + Math.round((acc / total) * speak);
    acc += n;
    return s;
  });
  let idx = 0;
  starts.forEach((s, i) => {
    if (frame >= s) idx = i;
  });
  const start = starts[idx]!;
  const end = idx + 1 < starts.length ? starts[idx + 1]! : slot.from + slot.durationInFrames;
  const p = ramp(frame, [start, start + 5], [0, 1], ease.out) * ramp(frame, [end - 4, end], [1, 0], ease.in);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: band.x, top: band.y, width: band.w, height: band.h, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            maxWidth: maxW,
            padding: `${th.sp(1)}px ${th.sp(2.5)}px`,
            borderRadius: th.sp(1.5),
            background: alpha(th.dark ? "#000000" : "#FFFFFF", th.dark ? 0.55 : 0.78),
            border: `1px solid ${th.c.line}`,
            backdropFilter: `blur(${12 * th.s}px)`,
            ...typeStyle(th, "body", { fontWeight: 600, color: th.c.ink, textAlign: "center" }),
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            opacity: p,
            transform: `translateY(${(1 - p) * 8 * th.s}px)`,
          }}
        >
          {chunks[idx]}
        </div>
      </div>
    </AbsoluteFill>
  );
};
