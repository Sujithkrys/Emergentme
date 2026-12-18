/**
 * Stage backgrounds (solid, spotlight, grid, mesh), film grain and vignette.
 * Rendered once under the whole film with the absolute frame, so drift never jumps at a cut.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { Background as BackgroundKind } from "@mintframe/spec";
import { alpha, mix } from "./color";
import { ramp, ease } from "./motion";
import { useTheme } from "./theme";

export const Background: React.FC<{
  kind: BackgroundKind;
  /** Absolute frames where the music drops: the stage blooms briefly. */
  drops?: number[];
}> = ({ kind, drops = [] }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { c, dark } = th;
  const bloom = drops.reduce((acc, d) => Math.max(acc, frame < d ? 0 : ramp(frame, [d, d + 26], [1, 0], ease.out)), 0);
  const dx = Math.sin(frame / 95) * 5;
  const dy = Math.cos(frame / 120) * 3.5;
  const glowA = (dark ? 0.15 : 0.08) + bloom * (dark ? 0.16 : 0.1);
  const lift = dark ? mix(c.bg, c.ink, 0.045) : mix(c.bg, "#FFFFFF", 0.7);

  let layer: React.ReactNode = null;
  if (kind === "solid") {
    // A very slow light drift (about 3% of the width over the film) plus a faint accent glow, so
    // light films never freeze once a scene is composed.
    const sx = 50 + Math.sin(frame / 140) * 3 + dx * 0.4;
    const sy = 42 + Math.cos(frame / 170) * 2 + dy * 0.4;
    layer = (
      <>
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 70% 60% at ${sx}% ${sy}%, ${lift} 0%, ${c.bg} 72%)`,
          }}
        />
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 46% 40% at ${100 - sx}% ${30 + (sy - 42) * 1.5}%, ${alpha(c.accent, (dark ? 0.07 : 0.06) + bloom * 0.06)} 0%, ${alpha(c.accent, 0)} 70%)`,
          }}
        />
      </>
    );
  } else if (kind === "spotlight") {
    layer = (
      <>
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 80% 70% at 50% 40%, ${lift} 0%, ${c.bg} 72%)`,
          }}
        />
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 55% 48% at ${50 + dx}% ${30 + dy}%, ${alpha(c.accent, glowA)} 0%, ${alpha(c.accent, 0)} 70%)`,
          }}
        />
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 34% 26% at ${50 - dx * 0.6}% ${18 + dy * 0.5}%, ${alpha(c.ink, dark ? 0.05 : 0.0)} 0%, transparent 70%)`,
          }}
        />
      </>
    );
  } else if (kind === "grid") {
    const cell = th.sp(12);
    const off = (frame * 0.25) % cell;
    layer = (
      <>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 70% at 50% 40%, ${lift} 0%, ${c.bg} 75%)` }} />
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${alpha(c.ink, dark ? 0.06 : 0.06)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(c.ink, dark ? 0.06 : 0.06)} 1px, transparent 1px)`,
            backgroundSize: `${cell}px ${cell}px`,
            backgroundPosition: `${off}px ${off * 0.6}px`,
            WebkitMaskImage: "radial-gradient(ellipse 70% 62% at 50% 45%, black 0%, transparent 78%)",
            maskImage: "radial-gradient(ellipse 70% 62% at 50% 45%, black 0%, transparent 78%)",
          }}
        />
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 50% 42% at ${50 + dx}% ${34 + dy}%, ${alpha(c.accent, glowA * 0.8)} 0%, transparent 70%)`,
          }}
        />
      </>
    );
  } else {
    // mesh: three soft colour fields drifting on slow Lissajous paths
    const t = frame / 30;
    const blob = (color: string, a: number, x: number, y: number, rx: number, ry: number) =>
      `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, ${alpha(color, a)} 0%, ${alpha(color, 0)} 70%)`;
    const k = dark ? 1 : 0.6;
    layer = (
      <>
        <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 70% at 50% 45%, ${lift} 0%, ${c.bg} 80%)` }} />
        <AbsoluteFill
          style={{
            background: [
              blob(c.accent, (0.22 + bloom * 0.12) * k, 30 + Math.sin(t * 0.21) * 8, 30 + Math.cos(t * 0.17) * 6, 50, 46),
              blob(c.accent2, 0.18 * k, 72 + Math.cos(t * 0.19) * 7, 62 + Math.sin(t * 0.23) * 7, 46, 50),
              blob(mix(c.accent, c.surface, 0.5), 0.2 * k, 55 + Math.sin(t * 0.15 + 2) * 10, 88 + Math.cos(t * 0.2) * 5, 60, 34),
            ].join(", "),
          }}
        />
      </>
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: c.bg, overflow: "hidden" }}>
      {layer}
    </AbsoluteFill>
  );
};

export const Vignette: React.FC = () => {
  const { dark, c } = useTheme();
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: dark
          ? "radial-gradient(ellipse 88% 82% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)"
          : `radial-gradient(ellipse 90% 85% at 50% 50%, transparent 62%, ${alpha(c.ink, 0.05)} 100%)`,
      }}
    />
  );
};

/** Animated film grain (seed changes every 2 frames). */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const seed = Math.floor(frame / 2) % 97;
  const w = Math.ceil(th.width / 2);
  const h = Math.ceil(th.height / 2);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: opacity ?? (th.dark ? 0.06 : 0.05), mixBlendMode: th.dark ? "normal" : "multiply" }}>
      <svg width={th.width} height={th.height} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0 }}>
        <filter id="mf-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="1" />
          </feComponentTransfer>
        </filter>
        <rect width={w} height={h} filter="url(#mf-grain)" />
      </svg>
    </AbsoluteFill>
  );
};
