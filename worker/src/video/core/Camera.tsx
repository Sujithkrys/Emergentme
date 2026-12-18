/**
 * Cameras.
 * - Camera3D: rotation on an outer layer at 1x, zoom as a 2D transform inside. Chrome rasterises
 *   3D layers at their own scale, so zooming the 3D layer itself would blur text.
 * - Focus2D: a flat 2D zoom toward a point (used for zoom-punches on anchors).
 */
import React from "react";
import { AbsoluteFill } from "remotion";

export const Camera3D: React.FC<{
  rx?: number;
  ry?: number;
  rz?: number;
  x?: number;
  y?: number;
  scale?: number;
  perspective?: number;
  origin?: string;
  children: React.ReactNode;
}> = ({ rx = 0, ry = 0, rz = 0, x = 0, y = 0, scale = 1, perspective = 2400, origin = "50% 50%", children }) => {
  const rotated = Math.abs(rx) + Math.abs(ry) + Math.abs(rz) > 0.02;
  return (
    <AbsoluteFill style={{ perspective, perspectiveOrigin: "50% 45%" }}>
      <AbsoluteFill
        style={{
          transform: rotated ? `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)` : undefined,
          transformOrigin: origin,
        }}
      >
        <AbsoluteFill style={{ transform: `translate(${x}px, ${y}px) scale(${scale})`, transformOrigin: origin }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * 2D zoom: content point `focus` moves toward the frame centre by `pull` (0..1) while scaling by `scale`.
 * At scale 1 and pull 0 it is the identity.
 */
export const Focus2D: React.FC<{
  scale: number;
  focus: { x: number; y: number };
  pull?: number;
  width: number;
  height: number;
  /** Keep this rect (scene coords) inside `bounds` (default: the frame) when it fits. */
  keep?: { x: number; y: number; w: number; h: number };
  bounds?: { x: number; y: number; w: number; h: number };
  /** Smallest punch always allowed even when `keep` cannot grow inside `bounds`. */
  minPunch?: number;
  children: React.ReactNode;
}> = ({ scale: want, focus, pull = 0.5, width, height, keep, bounds, minPunch = 1.05, children }) => {
  const cx = width / 2;
  const cy = height / 2;
  const b = bounds ?? { x: 0, y: 0, w: width, h: height };
  // With a keep rect, zoom only as far as it still fits (but always allow a small punch).
  const scale = keep && want > 1 ? Math.max(Math.min(want, minPunch), Math.min(want, b.w / keep.w, b.h / keep.h)) : want;
  // How far the anchor travels toward the centre grows with the zoom amount.
  const k = Math.min(1, Math.max(0, (scale - 1) / 0.5)) * pull;
  // Zoom around the anchor (keeps it in place), then shift it toward the centre by k.
  let tx = focus.x * (1 - scale) + (cx - focus.x) * k;
  let ty = focus.y * (1 - scale) + (cy - focus.y) * k;
  if (keep) {
    // Keep the rect inside the bounds; when it cannot fit, centre it across x and pin its top in y
    // (the top edge borders the headline, the bottom only meets the frame edge).
    const fit = (t: number, a: number, len: number, b0: number, span: number, pinStart: boolean) => {
      const lo = b0 - a * scale;
      const hi = b0 + span - (a + len) * scale;
      return lo <= hi ? Math.min(hi, Math.max(lo, t)) : pinStart ? lo : (lo + hi) / 2;
    };
    tx = fit(tx, keep.x, keep.w, b.x, b.w, false);
    ty = fit(ty, keep.y, keep.h, b.y, b.h, true);
  }
  return (
    <AbsoluteFill style={{ transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${scale})` }}>{children}</AbsoluteFill>
  );
};
