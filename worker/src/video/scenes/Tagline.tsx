/**
 * tagline: the payoff line, display size, words land on their schedule frames; on emphasisFrame
 * an accent sweep runs through the emphasis word(s). A slow push keeps it alive.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { longestWordFit } from "../core/measure";
import { ease, ramp } from "../core/motion";
import { measureStyle, useTheme } from "../core/theme";
import { WordReveal } from "../kit/text";
import { useFilm, type SceneProps } from "./common";

export const TaglineScene: React.FC<SceneProps<"tagline">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const c = layout.content;
  const maxW = c.w * (layout.orientation === "landscape" ? 0.84 : 0.98);
  const fit = longestWordFit(scene.props.text, maxW, measureStyle(th, "display"));
  const words = sched.words.map((w) => ({
    text: w.text,
    frame: w.frame,
    emphasisAt: w.emphasis && sched.emphasisFrame !== null ? sched.emphasisFrame : undefined,
  }));
  const push = 1 + ramp(frame, [0, sched.durationInFrames], [0, 0.04], ease.linear);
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
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${push})`,
        }}
      >
        <WordReveal words={words} frame={frame} role="display" fit={fit} maxWidth={maxW} duration={12} />
      </div>
    </AbsoluteFill>
  );
};
