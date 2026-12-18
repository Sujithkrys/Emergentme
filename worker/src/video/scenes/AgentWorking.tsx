/**
 * agent-working: a floating agent panel, slightly tilted in depth. Steps list dimmed (rowFrames),
 * a highlight bar glides to each active step (activeFrames, spinner), checks pop on checkFrames,
 * a progress rail fills, and the status chip flips to Done on doneFrame.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha, mix } from "../core/color";
import { lineCount } from "../core/measure";
import { ease, kf, pop, punch, ramp, enterPop } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { Camera3D } from "../core/Camera";
import { Icon } from "../kit/icons";
import { Check, Spinner } from "../kit/primitives";
import { LetterMark } from "../kit/Wordmark";
import { useFilm, type SceneProps } from "./common";

export const AgentWorkingScene: React.FC<SceneProps<"agent-working">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout, spec } = useFilm();
  const c = layout.content;
  const land = layout.orientation === "landscape";
  const steps = scene.props.steps;
  const b = th.type.body;
  const l = th.type.label;
  const W = land ? Math.min(c.w * 0.66, 1180 * th.s) : c.w;
  const pad = th.sp(4);
  const iconSz = Math.round(b.px * 1.0);
  const headerH = Math.round(Math.max(l.px * 2.2, b.px * b.lineHeight));
  const textW = W - pad * 2 - iconSz - th.sp(2.5);
  const rows = steps.map((s) => {
    const lines = Math.min(2, lineCount(s, textW, measureStyle(th, "body")));
    return { lines, h: lines * b.px * b.lineHeight + th.sp(2.5) };
  });
  const listTop = pad + headerH + th.sp(3.5);
  const rowY: number[] = [];
  let acc = listTop;
  rows.forEach((r) => {
    rowY.push(acc);
    acc += r.h + th.sp(0.5);
  });
  const railTop = acc + th.sp(2.5);
  const H = railTop + th.sp(0.5) + pad;
  const x0 = c.x + (c.w - W) / 2;
  const y0 = c.y + (c.h - H) / 2;

  const enter = enterPop(frame, sched.titleFrame - 4, th.spring);
  const d = sched.durationInFrames;
  const rx = kf(frame, [0, d], [9, 3], ease.linear) * (land ? 1 : 0.6);
  const ry = kf(frame, [0, d], [-6, 4], ease.linear) * (land ? 1 : 0.4);

  // active-step highlight glides between rows
  const activeIdx = sched.activeFrames.reduce((a, f, i) => (frame >= f ? i : a), -1);
  const hlY = kf(
    frame,
    sched.activeFrames.flatMap((f, i) => [f, f + 6]),
    sched.activeFrames.flatMap((_, i) => [rowY[Math.max(0, i - 1)]!, rowY[i]!]),
    ease.inOut,
  );
  const hlH = kf(
    frame,
    sched.activeFrames.flatMap((f) => [f, f + 6]),
    sched.activeFrames.flatMap((_, i) => [rows[Math.max(0, i - 1)]!.h, rows[i]!.h]),
    ease.inOut,
  );
  const hlOpacity = ramp(frame, [sched.activeFrames[0]!, sched.activeFrames[0]! + 4], [0, 1]) * ramp(frame, [sched.doneFrame, sched.doneFrame + 8], [1, 0]);
  const progress = kf(
    frame,
    [sched.activeFrames[0]!, ...sched.checkFrames],
    [0, ...sched.checkFrames.map((_, i) => (i + 1) / steps.length)],
    ease.inOut,
  );
  const done = ramp(frame, [sched.doneFrame, sched.doneFrame + 8], [0, 1], ease.out);
  const doneGlow = kf(frame, [sched.doneFrame, sched.doneFrame + 4, sched.doneFrame + 28], [0, 1, 0], ease.out);

  return (
    <AbsoluteFill>
      <Camera3D rx={rx} ry={ry} perspective={2600 * th.s}>
        <div
          style={{
            position: "absolute",
            left: x0,
            top: y0,
            width: W,
            height: H,
            opacity: Math.min(1, enter * 1.5),
            transform: `translateY(${(1 - enter) * 70 * th.s}px) scale(${(0.94 + 0.06 * enter) * punch(frame, sched.doneFrame, 0.012)})`,
            borderRadius: th.radius * 1.4,
            background: th.dark ? `linear-gradient(180deg, ${mix(th.c.surface, th.c.ink, 0.03)}, ${th.c.surface})` : th.c.surface,
            border: `1px solid ${doneGlow > 0 ? alpha(th.c.accent, 0.3 + 0.4 * doneGlow) : th.c.lineStrong}`,
            boxShadow: `${th.shadow.window}, 0 0 ${80 * th.s * doneGlow}px ${alpha(th.c.accent, 0.3 * doneGlow)}`,
            boxSizing: "border-box",
          }}
        >
          {/* header */}
          <div style={{ position: "absolute", left: pad, right: pad, top: pad, height: headerH, display: "flex", alignItems: "center", gap: th.sp(1.75) }}>
            <LetterMark name={spec.brand.name} size={Math.round(l.px * 2)} logoUrl={spec.brand.logoAssetUrl} />
            <div style={{ ...typeStyle(th, "body", { color: th.c.ink, fontWeight: 600 }), flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {scene.props.title}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: l.px * 0.5,
                height: l.px * 2,
                padding: `0 ${l.px * 0.8}px`,
                borderRadius: l.px,
                background: done > 0.5 ? th.c.accentSoft : th.dark ? alpha(th.c.ink, 0.06) : th.c.surface2,
                border: `1px solid ${done > 0.5 ? alpha(th.c.accent, 0.35) : th.c.line}`,
                ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1, color: done > 0.5 ? th.c.ink : th.c.ink2, whiteSpace: "nowrap" }),
                transform: `scale(${punch(frame, sched.doneFrame, 0.08)})`,
              }}
            >
              {done > 0.5 ? <Icon name="check" size={l.px} color={th.c.accent} stroke={2.6} /> : <Spinner size={l.px} frame={frame} />}
              {done > 0.5 ? "Done" : "Working"}
            </div>
          </div>
          <div style={{ position: "absolute", left: pad, right: pad, top: pad + headerH + th.sp(1.75), height: 1, background: th.c.line }} />
          {/* active highlight */}
          <div
            style={{
              position: "absolute",
              left: pad - th.sp(1.5),
              width: W - pad * 2 + th.sp(3),
              top: hlY,
              height: hlH,
              borderRadius: th.radius * 0.8,
              background: th.dark ? alpha(th.c.ink, 0.05) : alpha(th.c.accent, 0.06),
              border: `1px solid ${th.c.line}`,
              opacity: hlOpacity,
            }}
          />
          {steps.map((s, i) => {
            const shown = ramp(frame, [sched.rowFrames[i]!, sched.rowFrames[i]! + 10], [0, 1], ease.out);
            const isActive = i === activeIdx && frame < sched.checkFrames[i]!;
            const isDone = frame >= sched.checkFrames[i]!;
            const color = isDone ? th.c.ink2 : isActive ? th.c.ink : th.c.muted;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: pad,
                  width: W - pad * 2,
                  top: rowY[i]!,
                  height: rows[i]!.h,
                  display: "flex",
                  alignItems: "center",
                  gap: th.sp(2.5),
                  opacity: shown,
                  transform: `translateY(${(1 - shown) * 12 * th.s}px)`,
                }}
              >
                <div style={{ width: iconSz, height: iconSz, position: "relative", flexShrink: 0 }}>
                  {isDone ? (
                    <Check size={iconSz} frame={frame} at={sched.checkFrames[i]!} />
                  ) : isActive ? (
                    <Spinner size={iconSz} frame={frame} />
                  ) : (
                    <div style={{ position: "absolute", inset: iconSz * 0.12, borderRadius: "50%", border: `${Math.max(1.5, 2 * th.s)}px dashed ${alpha(th.c.muted, 0.7)}` }} />
                  )}
                </div>
                <div style={{ ...typeStyle(th, "body", { color, fontWeight: isActive ? 600 : th.type.body.weight }), flex: 1, minWidth: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {s}
                </div>
              </div>
            );
          })}
          {/* progress rail */}
          <div style={{ position: "absolute", left: pad, right: pad, top: railTop, height: Math.max(3, 4 * th.s), borderRadius: 4 * th.s, background: th.dark ? alpha(th.c.ink, 0.08) : alpha(th.c.ink, 0.07), overflow: "hidden" }}>
            <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4 * th.s, background: `linear-gradient(90deg, ${th.c.accent2}, ${th.c.accent})`, boxShadow: `0 0 ${12 * th.s}px ${alpha(th.c.accent, 0.6)}` }} />
          </div>
        </div>
      </Camera3D>
    </AbsoluteFill>
  );
};
