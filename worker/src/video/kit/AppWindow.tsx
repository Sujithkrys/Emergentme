/**
 * AppWindow: a floating product window (chrome bar, depth shadow) for arbitrary content.
 * Screen renderers draw their own chrome from the shared geometry; use this for custom panels.
 */
import React from "react";
import { alpha, mix } from "../core/color";
import { typeStyle, useTheme } from "../core/theme";
import { LetterMark } from "./Wordmark";

export const AppWindow: React.FC<{
  width: number;
  height: number;
  appName?: string;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ width, height, appName, children, style }) => {
  const th = useTheme();
  const l = th.type.label;
  const chromeH = Math.round(l.px * 2.6);
  const dot = l.px * 0.55;
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: th.radius * 1.2,
        background: th.c.surface,
        border: `1px solid ${th.c.lineStrong}`,
        boxShadow: th.shadow.window,
        overflow: "hidden",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: chromeH,
          borderBottom: `1px solid ${th.c.line}`,
          background: th.dark ? mix(th.c.surface, th.c.bg, 0.35) : mix(th.c.surface, th.c.bg, 0.6),
          display: "flex",
          alignItems: "center",
          padding: `0 ${l.px * 0.9}px`,
          gap: dot * 0.75,
        }}
      >
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: dot, height: dot, borderRadius: dot, background: alpha(th.c.ink, 0.15) }} />
        ))}
        {appName ? (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: l.px * 0.5 }}>
            <LetterMark name={appName} size={l.px * 1.15} logoUrl={null} />
            <span style={typeStyle(th, "label", { color: th.c.ink2, fontWeight: 600 })}>{appName}</span>
          </div>
        ) : null}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: chromeH, bottom: 0 }}>{children}</div>
    </div>
  );
};
