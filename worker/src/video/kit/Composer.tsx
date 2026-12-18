/** Composer: prompt box with label chip, typed text + caret, and a submit button that presses. */
import React from "react";
import { alpha, mix } from "../core/color";
import { measureText, wrapText } from "../core/measure";
import { measureStyle, typeStyle, useTheme, type Theme } from "../core/theme";
import type { Rect } from "../core/layout";
import { Icon } from "./icons";

export interface ComposerGeometry {
  width: number;
  height: number;
  pad: number;
  labelH: number;
  textTop: number;
  textH: number;
  lines: number;
  barTop: number;
  barH: number;
  /** Submit button rect, relative to the composer's top-left. */
  submit: Rect;
}

export function composerGeometry(th: Theme, width: number, text: string, hasLabel: boolean, submitLabel: string): ComposerGeometry {
  const pad = th.sp(3.5);
  const b = th.type.body;
  const l = th.type.label;
  const labelH = hasLabel ? Math.round(l.px * 2) + th.sp(2) : 0;
  const textW = width - pad * 2;
  const lines = Math.max(2, wrapText(text, textW, measureStyle(th, "body")).length);
  const textH = Math.ceil(lines * b.px * b.lineHeight);
  const barH = Math.round(l.px * 2.6);
  const textTop = pad + labelH;
  const barTop = textTop + textH + th.sp(2.5);
  const height = barTop + barH + pad;
  const btnH = barH;
  const btnW = measureText(submitLabel, measureStyle(th, "label", 600)) + l.px * 1.2 + btnH * 0.9 + l.px * 0.5;
  const submit = { x: width - pad - btnW, y: barTop, w: btnW, h: btnH };
  return { width, height, pad, labelH, textTop, textH, lines, barTop, barH, submit };
}

export const Composer: React.FC<{
  geo: ComposerGeometry;
  label: string | null;
  text: string;
  visible: number;
  caret: boolean;
  submitLabel: string;
  press?: number;
  /** 0..1 after send: text dims and the button confirms. */
  sent?: number;
  focus?: number;
}> = ({ geo, label, text, visible, caret, submitLabel, press = 0, sent = 0, focus = 1 }) => {
  const th = useTheme();
  const l = th.type.label;
  const shown = text.slice(0, visible);
  const iconSz = l.px * 1.25;
  return (
    <div
      style={{
        position: "relative",
        width: geo.width,
        height: geo.height,
        borderRadius: Math.min(geo.height / 2, th.radius * 1.6 + th.sp(1)),
        background: th.dark ? `linear-gradient(180deg, ${mix(th.c.surface, th.c.ink, 0.035)}, ${th.c.surface})` : th.c.surface,
        border: `1px solid ${focus > 0.5 ? alpha(th.c.accent, 0.35 * focus) : th.c.lineStrong}`,
        boxShadow: `${th.shadow.window}, 0 0 0 ${4 * th.s * focus}px ${alpha(th.c.accent, 0.08 * focus)}`,
        boxSizing: "border-box",
      }}
    >
      {label ? (
        <div style={{ position: "absolute", left: geo.pad, top: geo.pad, display: "flex", alignItems: "center", gap: l.px * 0.5 }}>
          <div
            style={{
              height: l.px * 2,
              padding: `0 ${l.px * 0.75}px`,
              borderRadius: l.px,
              background: th.c.accentSoft,
              display: "flex",
              alignItems: "center",
              gap: l.px * 0.45,
              ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1, color: th.dark ? mix(th.c.accent, "#FFFFFF", 0.35) : mix(th.c.accent, "#000000", 0.15) }),
              whiteSpace: "nowrap",
            }}
          >
            <Icon name="sparkles" size={l.px * 0.95} color={th.c.accent} stroke={2.2} />
            {label}
          </div>
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: geo.pad,
          right: geo.pad,
          top: geo.textTop,
          height: geo.textH,
          ...typeStyle(th, "body", { color: th.c.ink, fontWeight: th.type.body.weight }),
          opacity: 1 - sent * 0.45,
          transform: `translateY(${-sent * 6 * th.s}px)`,
          overflow: "hidden",
        }}
      >
        {shown.length === 0 ? (
          <span style={{ color: th.c.muted }}>{caret ? "" : ""}</span>
        ) : null}
        <span>{shown}</span>
        {caret ? (
          <span
            style={{
              display: "inline-block",
              width: Math.max(2, 3 * th.s),
              height: "1.1em",
              marginLeft: 2 * th.s,
              verticalAlign: "-0.18em",
              background: th.c.accent,
              borderRadius: 2,
            }}
          />
        ) : null}
      </div>
      {/* bottom bar */}
      <div
        style={{
          position: "absolute",
          left: geo.pad,
          top: geo.barTop,
          height: geo.barH,
          display: "flex",
          alignItems: "center",
          gap: l.px * 1.1,
        }}
      >
        <div
          style={{
            width: geo.barH,
            height: geo.barH,
            borderRadius: geo.barH / 2,
            border: `1px solid ${th.c.line}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="plus" size={iconSz} color={th.c.muted} />
        </div>
        <Icon name="paperclip" size={iconSz} color={th.c.muted} />
      </div>
      <div
        style={{
          position: "absolute",
          left: geo.submit.x - geo.barH - l.px * 0.5,
          top: geo.barTop,
          width: geo.barH,
          height: geo.barH,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="mic" size={iconSz} color={th.c.muted} />
      </div>
      <div
        style={{
          position: "absolute",
          left: geo.submit.x,
          top: geo.submit.y,
          width: geo.submit.w,
          height: geo.submit.h,
          borderRadius: geo.submit.h / 2,
          background: `linear-gradient(180deg, ${mix(th.c.accent, "#FFFFFF", 0.12)}, ${th.c.accent})`,
          color: th.c.accentInk,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: l.px * 0.45,
          transform: `scale(${1 - press * 0.08})`,
          boxShadow: `0 1px 0 ${alpha("#FFFFFF", 0.25)} inset, 0 ${6 * th.s}px ${20 * th.s}px ${alpha(th.c.accent, 0.3 + sent * 0.25)}`,
          ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1 }),
          whiteSpace: "nowrap",
        }}
      >
        {submitLabel}
        <Icon name={sent > 0.5 ? "check" : "arrowUp"} size={l.px} color={th.c.accentInk} stroke={2.6} />
      </div>
    </div>
  );
};
