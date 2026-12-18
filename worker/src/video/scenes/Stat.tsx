/**
 * stat: the figure rolls up with easeOutQuart from countStart to countEnd (statValueAt, the same
 * numbers the sound engine ticks on). A hairline meter fills underneath; on countEnd the figure
 * punches, glows and a ring bursts. The label rises on labelFrame.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { formatStat, statProgress, statValueAt } from "@mintframe/spec";
import { alpha } from "../core/color";
import { longestWordFit, measureText } from "../core/measure";
import { ease, punch, ramp, kf, entranceFrom } from "../core/motion";
import { measureStyle, useTheme } from "../core/theme";
import { Counter, RiseText } from "../kit/text";
import { useFilm, type SceneProps } from "./common";

export const StatScene: React.FC<SceneProps<"stat">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout, fpb } = useFilm();
  const c = layout.content;
  const props = scene.props;
  const finalText = formatStat(props.value, props);
  const current = formatStat(statValueAt(scene, fpb, frame), props);
  const prog = statProgress(frame, sched.countStart, sched.countEnd);
  const style = measureStyle(th, "display", 800);
  const fit = longestWordFit(finalText, c.w * 0.92, style);
  const numW = measureText(finalText, style) * fit;
  const end = sched.countEnd;
  const hit = kf(frame, [end, end + 3, end + 30], [0, 1, 0.3], ease.out) * (frame >= end ? 1 : 0);
  const burst = ramp(frame, [end, end + 24], [0, 1], ease.out);
  const appear = ramp(frame, [sched.countStart - 6, sched.countStart + 4], [entranceFrom(sched.countStart - 6), 1], ease.out);
  const d = th.type.display;
  const meterW = Math.min(c.w * 0.8, Math.max(numW * 0.9, 240 * th.s));
  const blockH = d.px * fit + th.sp(4) + th.sp(4) + th.type.body.px * th.type.body.lineHeight * 2;
  const top = c.y + (c.h - blockH) / 2;
  const cx = c.x + c.w / 2;
  const numCy = top + (d.px * fit) / 2;

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: cx - numW,
          top: numCy - numW,
          width: numW * 2,
          height: numW * 2,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${alpha(th.c.accent, (th.dark ? 0.18 : 0.1) + hit * 0.18)} 0%, transparent 62%)`,
        }}
      />
      {frame >= end && burst < 1 ? (
        <div
          style={{
            position: "absolute",
            left: cx - (numW * 0.6 + burst * numW * 0.5),
            top: numCy - (numW * 0.6 + burst * numW * 0.5),
            width: (numW * 0.6 + burst * numW * 0.5) * 2,
            height: (numW * 0.6 + burst * numW * 0.5) * 2,
            borderRadius: "50%",
            border: `${2 * th.s}px solid ${alpha(th.c.accent, 0.5 * (1 - burst))}`,
          }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          left: c.x,
          width: c.w,
          top,
          display: "flex",
          justifyContent: "center",
          opacity: appear,
          transform: `scale(${punch(frame, end, 0.06) * (0.96 + 0.04 * appear)})`,
          filter: appear < 0.98 ? `blur(${(1 - appear) * 10 * th.s}px)` : undefined,
        }}
      >
        <Counter
          current={current}
          final={finalText}
          role="display"
          weight={800}
          fit={fit}
          style={{ textShadow: hit > 0 ? `0 0 ${60 * th.s}px ${alpha(th.c.accent, 0.45 * hit)}` : undefined }}
        />
      </div>
      {/* meter */}
      <div
        style={{
          position: "absolute",
          left: cx - meterW / 2,
          top: top + d.px * fit + th.sp(4),
          width: meterW,
          height: Math.max(3, 4 * th.s),
          borderRadius: 4 * th.s,
          background: th.dark ? alpha(th.c.ink, 0.08) : alpha(th.c.ink, 0.08),
          overflow: "visible",
          opacity: appear,
        }}
      >
        <div style={{ width: `${prog * 100}%`, height: "100%", borderRadius: 4 * th.s, background: `linear-gradient(90deg, ${th.c.accent2}, ${th.c.accent})` }} />
        <div
          style={{
            position: "absolute",
            left: `calc(${prog * 100}% - ${6 * th.s}px)`,
            top: -4 * th.s,
            width: 12 * th.s,
            height: 12 * th.s,
            borderRadius: "50%",
            background: th.c.accent,
            boxShadow: `0 0 ${16 * th.s + hit * 20 * th.s}px ${alpha(th.c.accent, 0.8)}`,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: c.x, width: c.w, top: top + d.px * fit + th.sp(8), display: "flex", justifyContent: "center" }}>
        <RiseText frame={frame} at={sched.labelFrame} role="body" color={th.c.muted} align="center" maxWidth={Math.min(c.w, 900 * th.s)} clamp={2}>
          {props.label}
        </RiseText>
      </div>
    </AbsoluteFill>
  );
};
