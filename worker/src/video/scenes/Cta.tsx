/**
 * cta: headline rises (headlineFrame), a large accent button pops in (buttonFrame), the cursor
 * glides in (cursorIn) and presses it on the beat (clickFrame) with ripple and bloom, and the URL
 * settles underneath (urlFrame).
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { measureText } from "../core/measure";
import { ease, pop, pressCurve, ramp, ripple, kf } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { Cursor, cursorAt } from "../kit/Cursor";
import { Icon } from "../kit/icons";
import { Button } from "../kit/primitives";
import { headlineHeight, useFilm, type SceneProps, SlowPush } from "./common";
import { RiseText } from "../kit/text";

export const CtaScene: React.FC<SceneProps<"cta">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const c = layout.content;
  const b = th.type.body;
  const headW = layout.orientation === "landscape" ? c.w * 0.8 : c.w;
  const hh = headlineHeight(th, scene.props.headline, headW);
  const btnH = Math.round(b.px * 2.5);
  const btnW = measureText(scene.props.button, measureStyle(th, "body", 600)) + btnH * 1.1 + b.px * 1.5;
  const urlH = scene.props.url ? th.sp(4) + b.px * b.lineHeight : 0;
  const blockH = hh.h + th.sp(6) + btnH + urlH;
  const top = c.y + (c.h - blockH) / 2;
  const btnY = top + hh.h + th.sp(6);
  const btnCx = c.x + c.w / 2;
  const btnCy = btnY + btnH / 2;

  const s = pop(frame, sched.buttonFrame, th.punchy ? { damping: 12, stiffness: 190, mass: 0.7 } : { damping: 18, stiffness: 160, mass: 0.8 });
  const pr = pressCurve(frame, sched.clickFrame);
  const glow = kf(frame, [sched.clickFrame, sched.clickFrame + 4, sched.clickFrame + 30], [0, 1, 0.35], ease.out) * (frame >= sched.clickFrame ? 1 : 0);
  const target = { x: btnCx + btnW * 0.18, y: btnCy + btnH * 0.15 };
  const from = { x: target.x + 260 * th.s, y: target.y + 200 * th.s };
  const cur = cursorAt(frame, [
    { frame: sched.cursorIn, ...from },
    { frame: sched.clickFrame - 2, ...target },
    { frame: sched.durationInFrames, x: target.x + 24 * th.s, y: target.y + 30 * th.s },
  ]);

  return (
    <SlowPush frame={frame} duration={sched.durationInFrames}>
      <div style={{ position: "absolute", left: c.x + (c.w - headW) / 2, top, width: headW, display: "flex", justifyContent: "center" }}>
        <RiseText frame={frame} at={sched.headlineFrame} role="title" align="center" maxWidth={headW} clamp={2}>
          {scene.props.headline}
        </RiseText>
      </div>
      {/* bloom behind the button */}
      <div
        style={{
          position: "absolute",
          left: btnCx - btnW,
          top: btnCy - btnW * 0.6,
          width: btnW * 2,
          height: btnW * 1.2,
          background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(th.c.accent, (th.dark ? 0.2 : 0.12) * s + glow * 0.25)} 0%, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: btnCx - btnW / 2,
          top: btnY,
          width: btnW,
          height: btnH,
          display: "flex",
          justifyContent: "center",
          opacity: Math.min(1, s * 1.8),
          transform: `scale(${0.7 + 0.3 * s})`,
        }}
      >
        <Button label={scene.props.button} role="body" height={btnH} press={pr} glow={glow} style={{ width: btnW, gap: b.px * 0.4 }} icon={undefined} />
      </div>
      {scene.props.url && sched.urlFrame !== null ? (
        <div style={{ position: "absolute", left: c.x, width: c.w, top: btnY + btnH + th.sp(4), display: "flex", justifyContent: "center" }}>
          <RiseText frame={frame} at={sched.urlFrame} role="body" color={th.c.muted} align="center">
            <span style={{ display: "inline-flex", alignItems: "center", gap: b.px * 0.4, whiteSpace: "nowrap" }}>
              <Icon name="globe" size={b.px * 0.85} color={th.c.muted} />
              <span style={typeStyle(th, "body", { color: th.c.ink2 })}>{scene.props.url}</span>
            </span>
          </RiseText>
        </div>
      ) : null}
      <Cursor x={cur.x} y={cur.y} press={pr} ripple={ripple(frame, sched.clickFrame, 18)} opacity={ramp(frame, [sched.cursorIn, sched.cursorIn + 6], [0, 1], ease.out)} size={52 * th.s} />
    </SlowPush>
  );
};
