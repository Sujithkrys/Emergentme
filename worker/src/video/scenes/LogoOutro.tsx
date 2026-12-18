/**
 * logo-outro: the closing lockup. Mark lands (markFrame) with the same light streak as the reveal
 * (bookend), the name rises (nameFrame), the URL settles (urlFrame), then the frame fades to black
 * from fadeOutStart to the last frame (the score resolves here).
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { measureText } from "../core/measure";
import { ease, pop, ramp, kf } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { RiseText } from "../kit/text";
import { LetterMark, LightStreak } from "../kit/Wordmark";
import { useFilm, type SceneProps, SlowPush } from "./common";

export const LogoOutroScene: React.FC<SceneProps<"logo-outro">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout, spec } = useFilm();
  const c = layout.content;
  const name = spec.brand.name;
  const t = th.type.title;
  // The outro lockup is calmer than the reveal: title-size name, mark at 1.4x.
  const markSize = Math.round(t.px * 1.4);
  const gap = Math.round(t.px * 0.4);
  const st = measureStyle(th, "title", 700);
  const nameW = measureText(name, st);
  const horizontal = markSize + gap + nameW <= c.w * 0.94;
  const fit = horizontal ? 1 : Math.min(1, (c.w * 0.92) / nameW);
  const nameH = t.px * t.lineHeight * fit;
  const lockW = horizontal ? markSize + gap + nameW * fit : Math.max(markSize, nameW * fit);
  const lockH = horizontal ? Math.max(markSize, nameH) : markSize + gap + nameH;
  const urlH = scene.props.url ? th.sp(3.5) + th.type.body.px * th.type.body.lineHeight : 0;
  const top = c.y + (c.h - lockH - urlH) / 2;
  const left = c.x + (c.w - lockW) / 2;
  const markX = horizontal ? left : c.x + (c.w - markSize) / 2;
  const markY = horizontal ? top + (lockH - markSize) / 2 : top;
  const nameX = horizontal ? left + markSize + gap : c.x + (c.w - nameW * fit) / 2;
  const nameY = horizontal ? top + (lockH - nameH) / 2 : top + markSize + gap;

  const m = pop(frame, sched.markFrame, th.spring);
  const glow = kf(frame, [sched.markFrame, sched.markFrame + 4, sched.markFrame + 40], [0, 0.8, 0.2], ease.out);
  const sheen = ramp(frame, [sched.nameFrame, sched.nameFrame + 24], [0, 1], ease.inOut);
  const fade = ramp(frame, [sched.fadeOutStart, sched.durationInFrames - 1], [0, 1], ease.inOut);

  return (
    <AbsoluteFill>
      <SlowPush frame={frame} duration={sched.durationInFrames} amount={0.03}>
      <div
        style={{
          position: "absolute",
          left: c.x + c.w / 2 - lockW,
          top: top + lockH / 2 - lockW * 0.5,
          width: lockW * 2,
          height: lockW,
          background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(th.c.accent, (th.dark ? 0.16 : 0.08) * m + glow * 0.12)} 0%, transparent 70%)`,
        }}
      />
      <LightStreak frame={frame} at={sched.markFrame + 2} width={c.w * 0.7} x={markX + markSize / 2} y={markY + markSize / 2} />
      <div
        style={{
          position: "absolute",
          left: markX,
          top: markY,
          opacity: Math.min(1, m * 1.6),
          transform: `scale(${0.6 + 0.4 * m})`,
          filter: m < 0.97 ? `blur(${(1 - m) * 10 * th.s}px)` : undefined,
        }}
      >
        <LetterMark name={name} size={markSize} logoUrl={spec.brand.logoAssetUrl} sheen={sheen} glow={glow * 0.5} />
      </div>
      <div style={{ position: "absolute", left: nameX, top: nameY }}>
        <RiseText frame={frame} at={sched.nameFrame} role="title" weight={700}>
          <span style={{ ...typeStyle(th, "title", { fontSize: t.px * fit, fontWeight: 700, whiteSpace: "nowrap" }) }}>{name}</span>
        </RiseText>
      </div>
      {scene.props.url && sched.urlFrame !== null ? (
        <div style={{ position: "absolute", left: c.x, width: c.w, top: top + lockH + th.sp(3.5), display: "flex", justifyContent: "center" }}>
          <RiseText frame={frame} at={sched.urlFrame} role="body" color={th.c.muted} align="center">
            {scene.props.url}
          </RiseText>
        </div>
      ) : null}
      </SlowPush>
      {/* Dark films fade to black; light films fade the lockup back into the paper colour, so the
          last second never snaps from white to black. */}
      <AbsoluteFill style={{ background: th.dark ? "#000000" : th.c.bg, opacity: fade }} />
    </AbsoluteFill>
  );
};
