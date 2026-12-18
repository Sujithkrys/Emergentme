/**
 * hook: words land one by one (schedule.words), display size, lots of air.
 * Earlier lines sit a step dimmer so the last line lands as the punch.
 * style "stat": the figure slams in (valueFrame), its label follows, then the lines in title size.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { lineCount, longestWordFit } from "../core/measure";
import { ease, punch, ramp, kf, entranceFrom } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { RiseText, WordReveal } from "../kit/text";
import { useFilm, type SceneProps } from "./common";

export const HookScene: React.FC<SceneProps<"hook">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const c = layout.content;
  const lines = scene.props.lines;
  const stat = scene.props.style === "stat" && scene.props.stat && sched.stat ? scene.props.stat : null;
  const role = stat ? "title" : "display";
  const maxW = c.w * (layout.orientation === "landscape" ? 0.86 : 0.98);
  let fit = longestWordFit(lines.join(" "), maxW, measureStyle(th, role));
  {
    // Height fit: long hooks in narrow frames must not run into the caption band.
    const tt = th.type[role];
    const statH = stat ? th.type.display.px * 1.1 + th.type.body.px * 1.5 + th.sp(6.5) : 0;
    const avail = (c.h - statH) * 0.94;
    for (let i = 0; i < 4; i++) {
      const rows = lines.reduce((a, ln) => a + lineCount(ln, maxW / fit, measureStyle(th, role)), 0);
      const hgt = rows * tt.px * fit * tt.lineHeight;
      if (hgt <= avail) break;
      fit *= avail / hgt;
    }
  }
  const words = sched.words.map((w) => ({
    text: w.text,
    frame: w.frame,
    line: w.line,
    color: lines.length > 1 && w.line < lines.length - 1 ? th.c.ink2 : th.c.ink,
  }));
  const push = 1 + ramp(frame, [0, sched.durationInFrames], [0, 0.035], ease.linear);

  let statBlock: React.ReactNode = null;
  if (stat && sched.stat) {
    const v = sched.stat.valueFrame;
    const p = ramp(frame, [v, v + 8], [entranceFrom(v), 1], ease.out);
    const sFit = longestWordFit(stat.value, c.w * 0.95, measureStyle(th, "display", 800));
    statBlock = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: th.sp(1.5), marginBottom: th.sp(5) }}>
        <div
          style={{
            ...typeStyle(th, "display", { fontSize: th.type.display.px * sFit, fontWeight: 800, lineHeight: 1 }),
            color: th.c.ink,
            whiteSpace: "nowrap",
            opacity: p,
            filter: p < 0.98 ? `blur(${(1 - p) * 12 * th.s}px)` : undefined,
            transform: `scale(${punch(frame, v, 0.14) * (0.9 + 0.1 * p)})`,
            textShadow: `0 0 ${60 * th.s}px ${alpha(th.c.accent, 0.35 * kf(frame, [v, v + 4, v + 30], [0, 1, 0], ease.out))}`,
          }}
        >
          {stat.value}
        </div>
        <RiseText frame={frame} at={sched.stat.labelFrame} role="body" color={th.c.muted} align="center" maxWidth={c.w * 0.8}>
          {stat.label}
        </RiseText>
      </div>
    );
  }

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: c.x,
          top: c.y,
          width: c.w,
          height: c.h,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${push})`,
        }}
      >
        {statBlock}
        <WordReveal words={words} frame={frame} role={role} fit={fit} maxWidth={maxW} duration={12} lineGap={th.type[role].px * 0.04} />
      </div>
    </AbsoluteFill>
  );
};
