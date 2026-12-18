/**
 * logo-reveal (the usual music drop): the mark slams in on frame 0 with a glow burst, a light streak
 * and a sheen; the name opens letter by letter (letterFrames) as the mark slides into the lockup;
 * the tagline rises below. Wide names stack the mark above the name.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { measureText } from "../core/measure";
import { ease, pop, punch, ramp, kf } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { RiseText } from "../kit/text";
import { LetterMark, LightStreak } from "../kit/Wordmark";
import { useFilm, type SceneProps, SlowPush } from "./common";

export const LogoRevealScene: React.FC<SceneProps<"logo-reveal">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout, spec } = useFilm();
  const c = layout.content;
  const name = spec.brand.name;
  const d = th.type.display;
  const markSize = Math.round(d.px * 1.18);
  const gap = Math.round(d.px * 0.32);
  const nameStyle = measureStyle(th, "display");
  const nameW = measureText(name, nameStyle);
  const horizontal = markSize + gap + nameW <= c.w * 0.94;
  // Stacked names stay on one line, so the whole name must fit the width.
  const fit = horizontal ? 1 : Math.min(1, (c.w * 0.92) / nameW);
  const nameWf = nameW * fit;

  const m = sched.markFrame;
  const sIn = pop(frame, m, { damping: 13, stiffness: 160, mass: 0.8 });
  const markScale = (0.35 + 0.65 * sIn) * punch(frame, m + 8, 0.04);
  const markBlur = ramp(frame, [m, m + 10], [14, 0], ease.out) * th.s;
  const glow = kf(frame, [m, m + 3, m + 34], [0, 1, 0.25], ease.out);
  const sheen = ramp(frame, [m + 8, m + 30], [0, 1], ease.inOut);
  const open = ramp(frame, [sched.nameFrame - 4, sched.nameFrame + 14], [0, 1], ease.inOut);
  const lockW = horizontal ? markSize + gap + nameWf : Math.max(markSize, nameWf);
  const markX = horizontal ? (-(lockW - markSize) / 2) * open : 0;
  const nameLetters = Array.from(name);

  const nameH = d.px * d.lineHeight * fit;
  const tagH = scene.props.tagline ? th.sp(4) + th.type.body.px * th.type.body.lineHeight : 0;
  const lockH = horizontal ? Math.max(markSize, nameH) : markSize + gap + nameH;
  const top0 = c.y + (c.h - lockH - tagH) / 2;
  const markCx = c.x + c.w / 2 + markX;
  const markCy = horizontal ? top0 + lockH / 2 : top0 + markSize / 2;
  // Horizontal lockup: the name rides with the mark as it slides into place, so letters always
  // open to the right of the mark and never draw over it.
  const nameLeft = horizontal ? markCx + markSize / 2 + gap : c.x + c.w / 2 - nameWf / 2;
  const nameTop = horizontal ? markCy - nameH / 2 : top0 + markSize + gap;
  const tagTop = top0 + lockH + th.sp(4);

  return (
    <SlowPush frame={frame} duration={sched.durationInFrames}>
      {/* glow burst behind the mark */}
      <div
        style={{
          position: "absolute",
          left: markCx - markSize * 2.2,
          top: markCy - markSize * 2.2,
          width: markSize * 4.4,
          height: markSize * 4.4,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${alpha(th.c.accent, 0.45 * glow)} 0%, ${alpha(th.c.accent, 0.12 * glow)} 38%, transparent 70%)`,
        }}
      />
      <LightStreak frame={frame} at={m + 2} width={c.w * 0.9} x={markCx} y={markCy} />
      <div
        style={{
          position: "absolute",
          left: markCx - markSize / 2,
          top: markCy - markSize / 2,
          zIndex: 2,
          transform: `scale(${markScale}) rotate(${(1 - sIn) * -14}deg)`,
          filter: markBlur > 0.2 ? `blur(${markBlur}px)` : undefined,
          opacity: Math.min(1, sIn * 2),
        }}
      >
        <LetterMark name={name} size={markSize} logoUrl={spec.brand.logoAssetUrl} sheen={sheen} glow={glow * 0.6} />
      </div>
      <div
        style={{
          position: "absolute",
          left: nameLeft,
          top: nameTop,
          ...typeStyle(th, "display", { fontSize: d.px * fit, color: th.c.ink, whiteSpace: "pre" }),
          display: "flex",
        }}
      >
        {nameLetters.map((ch, i) => {
          const at = sched.letterFrames[i] ?? sched.nameFrame;
          const p = ramp(frame, [at, at + 12], [0, 1], ease.out);
          return (
            <span key={i} style={{ display: "inline-block", overflow: "hidden", padding: "0.06em 0 0.16em", margin: "-0.06em 0 -0.16em" }}>
              <span
                style={{
                  display: "inline-block",
                  transform: `translateY(${(1 - p) * 100}%)`,
                  opacity: Math.min(1, p * 1.6),
                  filter: p < 0.98 ? `blur(${(1 - p) * 8 * th.s}px)` : undefined,
                }}
              >
                {ch}
              </span>
            </span>
          );
        })}
      </div>
      {scene.props.tagline && sched.taglineFrame !== null ? (
        <div style={{ position: "absolute", left: c.x, top: tagTop, width: c.w, display: "flex", justifyContent: "center" }}>
          <RiseText frame={frame} at={sched.taglineFrame} role="body" color={th.c.muted} align="center" maxWidth={c.w * 0.85} clamp={2}>
            {scene.props.tagline}
          </RiseText>
        </div>
      ) : null}
    </SlowPush>
  );
};
