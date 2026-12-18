/**
 * prompt: an isolated composer floats in depth (two ghost layers behind it), the text types
 * with a human rhythm (charFrames), the camera eases in while typing, the cursor glides to the
 * submit button and presses it on submitFrame (click), then the composer sends.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { charsVisible, ease, pop, pressCurve, punch, ramp, ripple, enterPop } from "../core/motion";
import { useTheme } from "../core/theme";
import { Composer, composerGeometry } from "../kit/Composer";
import { Cursor, cursorAt } from "../kit/Cursor";
import { useFilm, type SceneProps } from "./common";

export const PromptScene: React.FC<SceneProps<"prompt">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const c = layout.content;
  const land = layout.orientation === "landscape";
  const W = land ? Math.min(c.w * 0.72, 1240 * th.s) : c.w;
  const geo = composerGeometry(th, W, scene.props.text, !!scene.props.label, scene.props.submit);
  const x0 = c.x + (c.w - W) / 2;
  const y0 = c.y + (c.h - geo.height) / 2;

  const enter = enterPop(frame, sched.composerFrame, th.spring);
  const visible = charsVisible(sched.charFrames, frame);
  const typing = frame >= sched.typeStart && frame <= sched.typeEnd + 2;
  const caret = frame < sched.sentFrame && (typing || Math.floor(frame / 9) % 2 === 0);
  const pr = pressCurve(frame, sched.submitFrame);
  const sent = ramp(frame, [sched.sentFrame, sched.sentFrame + 10], [0, 1], ease.out);
  const zoom =
    (1 + ramp(frame, [sched.typeStart, sched.submitFrame], [0, land ? 0.07 : 0.05], ease.inOut)) * punch(frame, sched.submitFrame, 0.018);
  const lift = sent * 10 * th.s;

  // cursor: glides in near the end of typing, lands on submit just before the press
  const sub = { x: x0 + geo.submit.x + geo.submit.w * 0.55, y: y0 + geo.submit.y + geo.submit.h * 0.6 };
  const arrive = sched.submitFrame - 3;
  const start = Math.max(sched.typeEnd - 10, arrive - 22);
  const from = { x: sub.x + 220 * th.s, y: sub.y + 170 * th.s };
  const cur = cursorAt(frame, [
    { frame: start, ...from },
    { frame: arrive, ...sub },
    { frame: sched.durationInFrames, x: sub.x + 30 * th.s, y: sub.y + 40 * th.s },
  ]);
  const curOpacity = ramp(frame, [start - 2, start + 6], [0, 1], ease.out);

  const ghosts = [2, 1].map((k) => (
    <div
      key={k}
      style={{
        position: "absolute",
        left: x0 + W * 0.04 * k,
        top: y0 + geo.height - geo.height * 0.4 + k * th.sp(2.6),
        width: W * (1 - 0.08 * k),
        height: geo.height * 0.4,
        borderRadius: th.radius * 1.6,
        background: th.dark ? th.c.surface2 : th.c.surface,
        border: `1px solid ${th.c.lineStrong}`,
        opacity: (0.85 - k * 0.3) * ramp(frame, [sched.composerFrame + 4 + k * 3, sched.composerFrame + 16 + k * 3], [0, 1], ease.out),
        boxShadow: th.shadow.card,
      }}
    />
  ));

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${x0 + W * 0.62}px ${y0 + geo.height * 0.55}px` }}>
        {/* accent pool under the composer */}
        <div
          style={{
            position: "absolute",
            left: x0 - W * 0.1,
            top: y0 + geo.height * 0.4,
            width: W * 1.2,
            height: geo.height * 1.1,
            background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(th.c.accent, (th.dark ? 0.18 : 0.1) * enter + sent * 0.1)} 0%, transparent 70%)`,
          }}
        />
        <div style={{ opacity: enter, transform: `translateY(${(1 - enter) * 30 * th.s}px)` }}>{ghosts}</div>
        <div
          style={{
            position: "absolute",
            left: x0,
            top: y0 - lift,
            opacity: Math.min(1, enter * 1.4),
            transform: `translateY(${(1 - enter) * 60 * th.s}px) scale(${0.94 + 0.06 * enter})`,
            filter: enter < 0.96 ? `blur(${(1 - enter) * 10 * th.s}px)` : undefined,
          }}
        >
          <Composer
            geo={geo}
            label={scene.props.label && sched.labelFrame !== null && frame >= sched.labelFrame ? scene.props.label : null}
            text={scene.props.text}
            visible={visible}
            caret={caret}
            submitLabel={scene.props.submit}
            press={pr}
            sent={sent}
            focus={1 - sent * 0.6}
          />
        </div>
        <Cursor x={cur.x} y={cur.y} press={pr} ripple={ripple(frame, sched.submitFrame)} opacity={curOpacity} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
