/**
 * problem: headline + pain points as a pile of notification cards. Each card lands on its
 * painFrame with a spring, a short jitter on impact and a slow float; earlier cards recede.
 * 16:9: headline left, pile right. 9:16 / 1:1: headline on top, pile below.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha } from "../core/color";
import { lineCount } from "../core/measure";
import { ease, pop, ramp } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { Icon } from "../kit/icons";
import { RiseText } from "../kit/text";
import { headlineHeight, useFilm, type SceneProps } from "./common";

const TIMES = ["now", "2m", "9m", "1h"];

export const ProblemScene: React.FC<SceneProps<"problem">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const c = layout.content;
  const land = layout.orientation === "landscape";
  const pains = scene.props.pains;
  const b = th.type.body;
  const l = th.type.label;

  // geometry
  const headW = land ? c.w * 0.4 : c.w;
  const hh = headlineHeight(th, scene.props.headline, headW);
  const cardW = land ? c.w * 0.52 : Math.min(c.w, c.w * 0.98);
  const iconSz = Math.round(l.px * 2.5);
  const padX = th.sp(2.75);
  const padY = th.sp(2.25);
  const textW = cardW - padX * 2 - iconSz - th.sp(2) - l.px * 2.2;
  const cardHs = pains.map((p) => {
    const lines = Math.min(2, lineCount(p, textW, measureStyle(th, "body")));
    return { lines, h: Math.max(iconSz, lines * b.px * b.lineHeight) + padY * 2 };
  });
  const gap = th.sp(2);
  const pileH = cardHs.reduce((a, x) => a + x.h, 0) + gap * (pains.length - 1);
  const headBlockH = hh.h;
  const pileX = land ? c.x + c.w - cardW : c.x + (c.w - cardW) / 2;
  let pileY: number;
  let headY: number;
  if (land) {
    pileY = c.y + (c.h - pileH) / 2;
    headY = c.y + (c.h - headBlockH) / 2;
  } else {
    const total = headBlockH + th.sp(6) + Math.min(pileH, c.h - headBlockH - th.sp(6));
    headY = c.y + Math.max(0, (c.h - total) / 2);
    pileY = headY + headBlockH + th.sp(6);
  }
  // Shrink the pile (about its top centre) when it would run past the content area.
  const pileScale = land ? Math.min(1, c.h / pileH) : Math.min(1, (c.y + c.h - pileY) / pileH);
  const pileOrigin = `${pileX + cardW / 2}px ${land ? pileY + pileH / 2 : pileY}px`;

  const offsets = [0, 1, -1, 0.5];
  const tilts = [-1.2, 0.9, -0.6, 0.7];
  let y = pileY;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: land ? c.x : c.x, top: headY, width: headW }}>
        <RiseText frame={frame} at={sched.headlineFrame} role="title" align={land ? "left" : "center"} maxWidth={headW} clamp={2}>
          {scene.props.headline}
        </RiseText>
      </div>
      <AbsoluteFill style={{ transform: pileScale < 1 ? `scale(${pileScale})` : undefined, transformOrigin: pileOrigin }}>
      {pains.map((p, i) => {
        const at = sched.painFrames[i]!;
        const s = pop(frame, at, { damping: th.punchy ? 13 : 18, stiffness: 190, mass: 0.75 });
        const k = frame - at;
        const jitter = k > 0 ? Math.sin(k * 1.9) * Math.exp(-k / 5) * 9 * th.s : 0;
        const float = Math.sin((frame + i * 23) / 22) * 3 * th.s;
        const later = pains.reduce((acc, _, j) => acc + (j > i ? ramp(frame, [sched.painFrames[j]!, sched.painFrames[j]! + 10], [0, 1]) : 0), 0);
        const geo = cardHs[i]!;
        const top = y;
        y += geo.h + gap;
        const dx = offsets[i % offsets.length]! * th.sp(2.5) * (land ? 1 : 0.5);
        const opacity = Math.min(1, s * 1.6) * (1 - later * 0.12);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: pileX + dx + jitter,
              top: top + float,
              width: cardW,
              height: geo.h,
              opacity,
              transform: `translateY(${(1 - s) * 70 * th.s}px) scale(${(0.9 + 0.1 * s) * (1 - later * 0.02)}) rotate(${tilts[i % 4]! * s + (1 - s) * 5}deg)`,
              transformOrigin: "50% 100%",
              borderRadius: th.radius * 1.1,
              background: th.dark ? `linear-gradient(180deg, ${th.c.surface2}, ${th.c.surface})` : th.c.surface,
              border: `1px solid ${th.c.lineStrong}`,
              boxShadow: th.shadow.card,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: th.sp(2),
              padding: `${padY}px ${padX}px`,
            }}
          >
            <div
              style={{
                width: iconSz,
                height: iconSz,
                borderRadius: iconSz * 0.28,
                background: th.c.warnSoft,
                border: `1px solid ${alpha(th.c.warn, 0.25)}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon name={i % 2 === 0 ? "alert" : "bell"} size={iconSz * 0.5} color={th.c.warn} stroke={2.2} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...typeStyle(th, "body", { color: th.c.ink }), display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{p}</div>
            </div>
            <div style={{ alignSelf: "flex-start", ...typeStyle(th, "label", { color: th.c.muted, whiteSpace: "nowrap" }), opacity: ramp(frame, [at + 4, at + 10], [0, 1], ease.out) }}>
              {TIMES[i] ?? "1h"}
            </div>
          </div>
        );
      })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
