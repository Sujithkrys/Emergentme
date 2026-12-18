/**
 * Transitions are the incoming scene's entry effect over its first TRANSITION_FRAMES (10) frames,
 * so every cut stays on the beat. The background layer is continuous and never transitions.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { TRANSITION_FRAMES, type Transition } from "@mintframe/spec";
import { ease, ramp } from "./motion";
import { useTheme } from "./theme";

export function entryStyle(transition: Transition, frame: number, width: number, s: number): React.CSSProperties {
  const D = TRANSITION_FRAMES;
  if (transition === "cut" || frame >= D) return {};
  const p = ramp(frame, [0, D], [0, 1], ease.out);
  switch (transition) {
    case "fade":
      return { opacity: ramp(frame, [0, D], [0, 1], ease.inOut) };
    case "rise":
      return { opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * 90 * s}px)` };
    case "zoom":
      return {
        opacity: Math.min(1, p * 2),
        transform: `scale(${1.22 - 0.22 * p})`,
        filter: p < 0.98 ? `blur(${(1 - p) * 14 * s}px)` : undefined,
      };
    case "whip":
      return {
        transform: `translateX(${(1 - p) * width * 0.35}px)`,
        filter: p < 0.97 ? `url(#mf-whip)` : undefined,
        opacity: Math.min(1, p * 3),
      };
    case "blur":
      return { opacity: Math.min(1, p * 1.5), filter: p < 0.98 ? `blur(${(1 - p) * 26 * s}px)` : undefined };
    default:
      return {};
  }
}

export const Entry: React.FC<{ transition: Transition; children: React.ReactNode }> = ({ transition, children }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const style = entryStyle(transition, frame, th.width, th.s);
  const whipAmount = transition === "whip" && frame < TRANSITION_FRAMES ? ramp(frame, [0, TRANSITION_FRAMES], [60 * th.s, 0], ease.out) : 0;
  return (
    <AbsoluteFill style={style}>
      {whipAmount > 0 ? (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id="mf-whip" x="-20%" y="0" width="140%" height="100%">
            <feGaussianBlur stdDeviation={`${whipAmount} 0`} />
          </filter>
        </svg>
      ) : null}
      {children}
    </AbsoluteFill>
  );
};
