/** Cursor: smooth eased path between anchors, press squash and click ripple. */
import React from "react";
import { alpha } from "../core/color";
import { ease, kf } from "../core/motion";
import { useTheme } from "../core/theme";

export interface Waypoint {
  frame: number;
  x: number;
  y: number;
}

/**
 * Position at `frame` along waypoints. Each segment eases in-out and bows slightly
 * (perpendicular arc) so the motion reads as a hand, not a robot.
 */
export function cursorAt(frame: number, pts: Waypoint[], arc = 0.12): { x: number; y: number } {
  if (!pts.length) return { x: 0, y: 0 };
  if (frame <= pts[0]!.frame) return { x: pts[0]!.x, y: pts[0]!.y };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (frame <= b.frame) {
      const span = Math.max(1, b.frame - a.frame);
      const raw = (frame - a.frame) / span;
      const p = ease.inOut(Math.min(1, Math.max(0, raw)));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const bow = Math.sin(Math.PI * p) * arc;
      return { x: a.x + dx * p - dy * bow, y: a.y + dy * p + dx * bow };
    }
  }
  const last = pts[pts.length - 1]!;
  return { x: last.x, y: last.y };
}

export const Cursor: React.FC<{
  x: number;
  y: number;
  /** 0..1 press squash */
  press?: number;
  /** 0..1 ripple progress (0 = none) */
  ripple?: number;
  opacity?: number;
  size?: number;
}> = ({ x, y, press = 0, ripple = 0, opacity = 1, size }) => {
  const th = useTheme();
  const sz = size ?? 44 * th.s;
  const light = !th.dark;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, opacity, zIndex: 80, pointerEvents: "none" }}>
      {ripple > 0 && ripple < 1 ? (
        <div
          style={{
            position: "absolute",
            left: -sz * 1.2 * ripple,
            top: -sz * 1.2 * ripple,
            width: sz * 2.4 * ripple,
            height: sz * 2.4 * ripple,
            borderRadius: "50%",
            border: `${2 * th.s}px solid ${alpha(th.c.accent, 0.75 * (1 - ripple))}`,
            background: alpha(th.c.accent, 0.16 * (1 - ripple)),
          }}
        />
      ) : null}
      <svg
        width={sz}
        height={sz}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: -sz * 0.14,
          top: -sz * 0.08,
          transform: `scale(${1 - press * 0.16})`,
          transformOrigin: "14% 8%",
          overflow: "visible",
          filter: `drop-shadow(0 ${3 * th.s}px ${6 * th.s}px rgba(0,0,0,${light ? 0.25 : 0.55}))`,
        }}
      >
        <path
          d="M3.2 2 L3.2 19.2 L7.6 15.1 L10.6 21.7 L13.3 20.5 L10.4 14.1 L16.4 14.1 Z"
          fill={light ? "#111114" : "#FFFFFF"}
          stroke={light ? "#FFFFFF" : "#111114"}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/** Opacity for a cursor fading in at `inAt`. */
export const cursorFade = (frame: number, inAt: number) => kf(frame, [inAt, inAt + 6], [0, 1], ease.out);
