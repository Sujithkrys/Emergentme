/**
 * feature-grid: 3-4 cards fly in from depth on cardFrames (rotateX + z, flattened once settled),
 * icons draw in on iconFrames, under a slow camera drift. 16:9 = one row; 1:1 = 2x2 for four
 * cards; 9:16 = a column of horizontal cards.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { alpha, mix } from "../core/color";
import { lineCount } from "../core/measure";
import { ease, kf, pop, ramp, enterPop } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import { Camera3D } from "../core/Camera";
import { Icon } from "../kit/icons";
import { Headline, headlineSplit, useFilm, type SceneProps, SlowPush } from "./common";

export const FeatureGridScene: React.FC<SceneProps<"feature-grid">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const items = scene.props.items;
  const n = items.length;
  const split = headlineSplit(th, layout, scene.props.headline);
  const l = th.type.label;
  const b = th.type.body;
  const portrait = layout.orientation === "portrait";
  const square = layout.orientation === "square";
  const area0 = split.area;
  const land = !portrait && !square;
  // Four cards in 16:9 read better as a 2x2 of wide horizontal cards than a row of narrow ones.
  const land4 = land && n === 4;
  // Three cards in a square frame stack as full-width horizontal cards (three narrow columns
  // would squeeze titles onto two lines and drop the body copy to label size).
  const stack = portrait || (square && n === 3);
  const cols = stack ? 1 : n === 4 ? 2 : square ? 2 : n;
  const rows = Math.ceil(n / cols);
  const gap = th.sp(stack ? 2.5 : 3);
  const maxW = land4 ? Math.min(area0.w, 2 * 680 * th.s + gap) : land ? Math.min(area0.w, n * 560 * th.s + (n - 1) * gap) : area0.w;
  // Wide cards carry body-size copy; title and body then differ by weight + colour.
  const bodyRole = land || stack ? "body" : "label";
  const bt = th.type[bodyRole];
  const cardW = (maxW - gap * (cols - 1)) / cols;
  const horizontal = stack || land4;
  const pad = th.sp(stack ? 3 : land4 ? 3.5 : 4.5);
  const iconSz = Math.round(l.px * (horizontal ? 3 : 3.4));
  const textW = horizontal ? cardW - pad * 2 - iconSz - th.sp(2.5) : cardW - pad * 2;
  const titleLines = Math.min(2, Math.max(...items.map((it) => lineCount(it.title, textW, measureStyle(th, "body", 600)))));
  const bodyLines = Math.min(4, Math.max(...items.map((it) => lineCount(it.body, textW, measureStyle(th, bodyRole, 400)))));
  const textH = titleLines * b.px * b.lineHeight + th.sp(1) + bodyLines * bt.px * bt.lineHeight;
  const iconGap = th.sp(portrait ? 3 : 6);
  const cardH = horizontal ? Math.max(iconSz, textH) + pad * 2 : pad * 2 + iconSz + iconGap + textH;
  const gridH = rows * cardH + (rows - 1) * gap;
  // Centre headline + grid as one group when the grid is shorter than the area.
  const slack = Math.max(0, split.area.h - gridH);
  const shift = split.head ? slack / 2 : 0;
  const head = split.head ? { ...split.head, y: split.head.y + shift } : null;
  const area = { ...split.area, y: split.area.y + shift, h: split.area.h - shift };
  const scale = gridH > area.h ? area.h / gridH : 1;
  const gx = area.x + (area.w - maxW * scale) / 2;
  const gy = split.head ? area.y : area.y + (area.h - gridH * scale) / 2;
  const d = sched.durationInFrames;
  const ry = kf(frame, [0, d], [-5, 4], ease.linear) * (stack ? 0.3 : 1);
  const rx = kf(frame, [0, d], [6, 2], ease.linear);

  return (
    <SlowPush frame={frame} duration={sched.durationInFrames}>
      {head && scene.props.headline && sched.headlineFrame !== null ? (
        <Headline text={scene.props.headline} frame={frame} at={sched.headlineFrame} rect={head} />
      ) : null}
      <Camera3D rx={rx} ry={ry} perspective={2600 * th.s}>
        <div style={{ position: "absolute", left: gx, top: gy, width: maxW, height: gridH, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
          {items.map((it, i) => {
            const at = sched.cardFrames[i]!;
            const s = enterPop(frame, at, th.punchy ? { damping: 15, stiffness: 150, mass: 0.8 } : { damping: 22, stiffness: 110, mass: 0.9 });
            const col = i % cols;
            const row = Math.floor(i / cols);
            const glow = ramp(frame, [at + 6, at + 26], [1, 0]);
            const draw = ramp(frame, [sched.iconFrames[i]!, sched.iconFrames[i]! + 14], [0, 1], ease.out);
            const settled = s > 0.995;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: col * (cardW + gap),
                  top: row * (cardH + gap),
                  width: cardW,
                  height: cardH,
                  borderRadius: th.radius * 1.3,
                  background: th.dark ? `linear-gradient(180deg, ${mix(th.c.surface, th.c.ink, 0.035)}, ${th.c.surface})` : th.c.surface,
                  border: `1px solid ${glow > 0.05 ? alpha(th.c.accent, 0.25 + 0.4 * glow) : th.c.lineStrong}`,
                  boxShadow: `${th.shadow.card}, 0 0 ${40 * th.s * glow}px ${alpha(th.c.accent, 0.25 * glow)}`,
                  boxSizing: "border-box",
                  padding: pad,
                  display: "flex",
                  flexDirection: horizontal ? "row" : "column",
                  alignItems: horizontal ? "center" : "flex-start",
                  gap: horizontal ? th.sp(2.5) : iconGap,
                  opacity: Math.min(1, s * 1.8),
                  transform: settled ? undefined : `perspective(${1400 * th.s}px) translate3d(0, ${(1 - s) * 160 * th.s}px, ${(1 - s) * -500 * th.s}px) rotateX(${(1 - s) * 34}deg)`,
                }}
              >
                <div
                  style={{
                    width: iconSz,
                    height: iconSz,
                    borderRadius: iconSz * 0.3,
                    flexShrink: 0,
                    background: th.c.accentSoft,
                    border: `1px solid ${alpha(th.c.accent, 0.28)}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name={it.icon} size={iconSz * 0.5} color={th.c.accent} stroke={2} draw={draw} />
                </div>
                <div style={{ minWidth: 0, flex: horizontal ? 1 : undefined }}>
                  <div style={{ ...typeStyle(th, "body", { color: th.c.ink, fontWeight: 600 }), display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{it.title}</div>
                  <div style={{ ...typeStyle(th, bodyRole, { color: bodyRole === "body" ? th.c.muted : th.c.ink2, fontWeight: 400 }), marginTop: th.sp(1), display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{it.body}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Camera3D>
    </SlowPush>
  );
};
