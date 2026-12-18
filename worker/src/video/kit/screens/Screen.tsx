/**
 * Screen renderers for every Screen.kind (dashboard, table, chat, editor, kanban, analytics),
 * drawn from the shared geometry in ./layout.ts so anchors match pixels.
 */
import React from "react";
import type { Screen, ScreenItem, ScreenSchedule } from "@mintframe/spec";
import { alpha, mix } from "../../core/color";
import { ease, ramp } from "../../core/motion";
import { typeStyle, useTheme, type Theme } from "../../core/theme";
import type { Rect } from "../../core/layout";
import { Icon, NAV_ICON_CYCLE } from "../icons";
import { Avatar, Button, Check, StatusIcon, statusColor } from "../primitives";
import { LetterMark } from "../Wordmark";
import type { ScreenGeo } from "./layout";

export interface ScreenState {
  /** Item clicked: selected styling from frame `at`. */
  selected?: { id: string; at: number } | null;
  /** Current press amount (0..1) on an anchor. */
  press?: { anchor: string; amount: number } | null;
  /** Text typed into the search/input field. */
  typed?: { text: string; visible: number; focus: number; caret: boolean } | null;
  /** 0..1 after the primary button was clicked. */
  primaryDone?: number;
  /** Progress (0..1) of a warn item flipping to good, by id. */
  flip?: Record<string, number>;
  /** Item lifted toward the camera (isolated in depth). */
  lift?: { id: string; p: number; copy?: boolean } | null;
  /** Active nav index. */
  activeNav?: number;
}

const abs = (r: Rect, extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: "absolute",
  left: r.x,
  top: r.y,
  width: r.w,
  height: r.h,
  boxSizing: "border-box",
  ...extra,
});

const clampLines = (n: number): React.CSSProperties => ({
  display: "-webkit-box",
  WebkitLineClamp: n,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

function parseNumber(v: string | null): number | null {
  if (!v) return null;
  const m = v.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Math.abs(parseFloat(m[0])) : null;
}

function effectiveStatus(item: ScreenItem, state: ScreenState): { status: ScreenItem["status"]; flip: number } {
  const f = state.flip?.[item.id] ?? 0;
  if (item.status === "warn" && f >= 0.5) return { status: "good", flip: f };
  return { status: item.status, flip: f };
}

const appear = (frame: number, at: number, th: Theme): React.CSSProperties => {
  const p = ramp(frame, [at, at + 10], [0, 1], ease.out);
  return { opacity: p, transform: `translateY(${(1 - p) * 14 * th.s}px)` };
};

// ---------------------------------------------------------------- window chrome

const Chrome: React.FC<{ screen: Screen; geo: ScreenGeo }> = ({ screen, geo }) => {
  const th = useTheme();
  const l = th.type.label;
  const dot = l.px * 0.55;
  return (
    <div
      style={abs(
        { x: 0, y: 0, w: geo.w, h: geo.chromeH },
        {
          borderBottom: `1px solid ${th.c.line}`,
          background: th.dark ? mix(th.c.surface, th.c.bg, 0.35) : mix(th.c.surface, th.c.bg, 0.6),
          display: "flex",
          alignItems: "center",
          padding: `0 ${l.px * 0.9}px`,
        },
      )}
    >
      <div style={{ display: "flex", gap: dot * 0.75 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: dot, height: dot, borderRadius: dot, background: alpha(th.c.ink, th.dark ? 0.16 : 0.14) }} />
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: l.px * 0.5,
          pointerEvents: "none",
        }}
      >
        <LetterMark name={screen.appName} size={l.px * 1.15} logoUrl={null} />
        <span style={typeStyle(th, "label", { color: th.c.ink2, fontWeight: 600, whiteSpace: "nowrap" })}>{screen.appName}</span>
      </div>
    </div>
  );
};

const Sidebar: React.FC<{ screen: Screen; geo: ScreenGeo; frame: number; at: number; state: ScreenState }> = ({ screen, geo, frame, at, state }) => {
  const th = useTheme();
  if (!geo.sidebar) return null;
  const l = th.type.label;
  const active = state.activeNav ?? 0;
  return (
    <>
      <div
        style={abs(geo.sidebar, {
          background: th.dark ? mix(th.c.surface, th.c.bg, 0.25) : mix(th.c.surface, th.c.bg, 0.45),
          borderRight: `1px solid ${th.c.line}`,
        })}
      />
      {(screen.nav ?? []).map((label, i) => {
        const r = geo.nav[i]!;
        const on = i === active;
        const pressed = state.press?.anchor === `nav:${i}` ? state.press.amount : 0;
        return (
          <div
            key={i}
            style={abs(r, {
              borderRadius: l.px * 0.6,
              background: on ? (th.dark ? alpha(th.c.ink, 0.07) : alpha(th.c.ink, 0.05)) : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: geo.rail ? "center" : "flex-start",
              gap: l.px * 0.6,
              padding: geo.rail ? 0 : `0 ${l.px * 0.6}px`,
              transform: `scale(${1 - pressed * 0.05})`,
              ...appear(frame, at + 4 + i * 2, th),
            })}
          >
            <Icon name={NAV_ICON_CYCLE[i % NAV_ICON_CYCLE.length]!} size={l.px * 1.05} color={on ? th.c.ink : th.c.muted} />
            {geo.rail ? null : (
              <span style={typeStyle(th, "label", { color: on ? th.c.ink : th.c.muted, fontWeight: on ? 600 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>
                {label}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
};

const SearchField: React.FC<{ r: Rect; state: ScreenState; placeholder: string; tall?: boolean; pressed: number }> = ({ r, state, placeholder, pressed }) => {
  const th = useTheme();
  const l = th.type.label;
  const typed = state.typed;
  const focus = typed?.focus ?? 0;
  const text = typed ? typed.text.slice(0, typed.visible) : "";
  return (
    <div
      style={abs(r, {
        borderRadius: r.h / 2,
        background: th.dark ? alpha(th.c.ink, 0.05) : th.c.surface2,
        border: `1px solid ${focus > 0 ? alpha(th.c.accent, 0.4 + 0.4 * focus) : th.c.line}`,
        boxShadow: focus > 0 ? `0 0 0 ${4 * th.s * focus}px ${alpha(th.c.accent, 0.14 * focus)}` : undefined,
        display: "flex",
        alignItems: "center",
        gap: l.px * 0.5,
        padding: `0 ${l.px * 0.8}px`,
        transform: `scale(${1 - pressed * 0.03})`,
        overflow: "hidden",
      })}
    >
      <Icon name="search" size={l.px * 1.05} color={focus > 0 ? th.c.ink2 : th.c.muted} />
      <span style={typeStyle(th, "label", { color: text ? th.c.ink : th.c.muted, whiteSpace: "nowrap", overflow: "hidden", fontWeight: text ? 500 : 500 })}>
        {text || (focus > 0 ? "" : placeholder)}
      </span>
      {typed?.caret ? <span style={{ width: Math.max(2, 2.5 * th.s), height: l.px * 1.15, background: th.c.accent, borderRadius: 1, marginLeft: -l.px * 0.35 }} /> : null}
    </div>
  );
};

// ---------------------------------------------------------------- charts

function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const LineChart: React.FC<{ r: Rect; data: number[]; p: number; uid: string }> = ({ r, data, p, uid }) => {
  const th = useTheme();
  const pad = th.sp(2.5);
  const W = r.w - pad * 2;
  const H = r.h - pad * 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => ({ x: pad + (i / (data.length - 1)) * W, y: pad + H - ((v - min) / span) * H * 0.82 - H * 0.08 }));
  const d = smoothPath(pts);
  const area = `${d} L ${pts[pts.length - 1]!.x} ${pad + H} L ${pts[0]!.x} ${pad + H} Z`;
  // end-dot position along the drawn portion
  const fi = p * (data.length - 1);
  const i0 = Math.floor(fi);
  const i1 = Math.min(data.length - 1, i0 + 1);
  const ft = fi - i0;
  const end = { x: pts[i0]!.x + (pts[i1]!.x - pts[i0]!.x) * ft, y: pts[i0]!.y + (pts[i1]!.y - pts[i0]!.y) * ft };
  const clipW = pad + W * p;
  return (
    <svg width={r.w} height={r.h} style={abs(r, { overflow: "visible" })}>
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={th.c.accent} stopOpacity={th.dark ? 0.32 : 0.2} />
          <stop offset="1" stopColor={th.c.accent} stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect x={0} y={-20} width={clipW} height={r.h + 40} />
        </clipPath>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <line key={g} x1={pad} x2={pad + W} y1={pad + H * g} y2={pad + H * g} stroke={th.c.line} strokeWidth={1} strokeDasharray={g === 1 ? undefined : `${4 * th.s} ${6 * th.s}`} />
      ))}
      <g clipPath={`url(#${uid}-clip)`}>
        <path d={area} fill={`url(#${uid}-fill)`} />
        <path d={d} fill="none" stroke={th.c.accent} strokeWidth={3.2 * th.s} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {p > 0.02 ? (
        <>
          <circle cx={end.x} cy={end.y} r={11 * th.s} fill={alpha(th.c.accent, 0.22)} />
          <circle cx={end.x} cy={end.y} r={5.5 * th.s} fill={th.c.accent} stroke={th.c.surface} strokeWidth={2.5 * th.s} />
        </>
      ) : null}
    </svg>
  );
};

const BarChart: React.FC<{ r: Rect; data: number[]; p: number }> = ({ r, data, p }) => {
  const th = useTheme();
  const pad = th.sp(2.5);
  const W = r.w - pad * 2;
  const H = r.h - pad * 2;
  const max = Math.max(...data) || 1;
  const n = data.length;
  const gap = Math.min(th.sp(2), (W / n) * 0.35);
  const bw = (W - gap * (n - 1)) / n;
  return (
    <svg width={r.w} height={r.h} style={abs(r, { overflow: "visible" })}>
      {[0.33, 0.66, 1].map((g) => (
        <line key={g} x1={pad} x2={pad + W} y1={pad + H * g} y2={pad + H * g} stroke={th.c.line} strokeWidth={1} strokeDasharray={g === 1 ? undefined : `${4 * th.s} ${6 * th.s}`} />
      ))}
      {data.map((v, i) => {
        const local = ramp(p, [i / (n + 3), (i + 4) / (n + 3)], [0, 1], ease.out);
        const h = (v / max) * H * 0.92 * local;
        const last = i === n - 1;
        return (
          <rect
            key={i}
            x={pad + i * (bw + gap)}
            y={pad + H - h}
            width={bw}
            height={Math.max(0, h)}
            rx={Math.min(bw / 2, 6 * th.s)}
            fill={last ? th.c.accent : alpha(th.c.accent, th.dark ? 0.32 : 0.26)}
          />
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------- the screen

export const ScreenView: React.FC<{
  screen: Screen;
  geo: ScreenGeo;
  frame: number;
  sched: ScreenSchedule;
  state?: ScreenState;
  uid: string;
}> = ({ screen, geo, frame, sched, state = {}, uid }) => {
  const th = useTheme();
  const b = th.type.body;
  const l = th.type.label;
  const itemAt = (i: number) => sched.itemFrames[i] ?? sched.screenFrame;
  const chartP = sched.chart ? ramp(frame, [sched.chart.start, sched.chart.end], [0, 1], ease.inOut) : 1;
  const pressOn = (anchor: string) => (state.press?.anchor === anchor ? state.press.amount : 0);
  const sel = (id: string) => (state.selected && state.selected.id === id ? ramp(frame, [state.selected.at, state.selected.at + 6], [0, 1], ease.out) : 0);
  const liftOf = (id: string) => (state.lift && state.lift.id === id ? state.lift.p : 0);
  const headerAt = sched.screenFrame + 4;

  const itemStyle = (i: number, id: string): React.CSSProperties => {
    const a = appear(frame, itemAt(i), th);
    const lift = liftOf(id);
    const pr = pressOn(`item:${id}`);
    return {
      ...a,
      transform: `${a.transform ?? ""} scale(${1 - pr * 0.02})`,
      // the original hides as its lifted copy (LiftedItem) rises out of the window
      opacity: (a.opacity as number) * (state.lift?.copy ? 1 : 1 - lift),
      zIndex: lift > 0 ? 5 : undefined,
    };
  };

  let body: React.ReactNode = null;
  switch (screen.kind) {
    case "table":
      body = geo.items.map((g, i) => {
        const it = screen.items[i]!;
        const { status, flip } = effectiveStatus(it, state);
        const s = sel(it.id);
        const lift = liftOf(it.id);
        return (
          <div key={it.id} style={abs(g.rect, { ...itemStyle(i, it.id) })}>
            {lift > 0 ? (
              <div style={{ position: "absolute", inset: 0, borderRadius: th.radius * 0.6, boxShadow: th.shadow.lift, opacity: lift }} />
            ) : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: th.radius * 0.6,
                background:
                  lift > 0
                    ? mix(th.c.surface, th.c.accent, (th.dark ? 0.1 : 0.06) * lift)
                    : s > 0
                      ? alpha(th.c.accent, (th.dark ? 0.12 : 0.08) * s)
                      : "transparent",
                border: lift > 0 ? `1px solid ${alpha(th.c.accent, 0.4 * lift)}` : "none",
              }}
            />
            {i > 0 && lift === 0 && s === 0 ? (
              <div style={{ position: "absolute", left: th.sp(1.5), right: th.sp(1.5), top: 0, height: 1, background: th.c.line }} />
            ) : null}
            {s > 0 ? (
              <div style={{ position: "absolute", left: 0, top: g.rect.h * 0.2, width: 3 * th.s, height: g.rect.h * 0.6, borderRadius: 2, background: th.c.accent, opacity: s }} />
            ) : null}
            <div style={{ position: "absolute", left: th.sp(1.5), top: 0, height: g.rect.h, display: "flex", alignItems: "center" }}>
              <div style={{ position: "relative", width: l.px * 1.35, height: l.px * 1.35 }}>
                <div style={{ position: "absolute", inset: 0, opacity: flip > 0 && flip < 1 ? Math.abs(flip - 0.5) * 2 : 1, transform: `scale(${flip > 0 && flip < 1 ? 0.7 + 0.3 * Math.abs(flip - 0.5) * 2 : 1})` }}>
                  <StatusIcon status={status} size={l.px * 1.35} />
                </div>
              </div>
            </div>
            <div style={abs({ x: g.text!.x - g.rect.x, y: g.text!.y - g.rect.y, w: g.text!.w, h: g.text!.h }, { display: "flex", alignItems: "center" })}>
              <span style={{ ...typeStyle(th, "body", { color: th.c.ink }), ...clampLines(g.lines) }}>{it.label}</span>
            </div>
            {it.value ? (
              <div style={abs({ x: g.meta!.x - g.rect.x, y: g.meta!.y - g.rect.y, w: g.meta!.w, h: g.meta!.h }, { display: "flex", alignItems: "center", justifyContent: "flex-end" })}>
                <span
                  style={typeStyle(th, "body", {
                    color: status === "warn" ? th.c.warn : status === "accent" ? th.c.accent : th.c.ink,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    fontVariantNumeric: "tabular-nums",
                  })}
                >
                  {it.value}
                </span>
              </div>
            ) : null}
          </div>
        );
      });
      break;
    case "chat":
      body = (
        <>
          {geo.items.map((g, i) => {
            const it = screen.items[i]!;
            const agent = g.agent;
            const avatarSz = l.px * 2.3;
            const lift = liftOf(it.id);
            const author = it.value ?? "";
            return (
              <div key={it.id} style={{ position: "absolute", left: 0, top: 0, ...itemStyle(i, it.id) }}>
                <div style={{ position: "absolute", left: geo.body.x, top: g.rect.y }}>
                  {agent ? <LetterMark name={screen.appName} size={avatarSz} logoUrl={null} /> : <Avatar name={author.split(",")[0] || it.id} size={avatarSz} />}
                </div>
                <div
                  style={abs(g.rect, {
                    borderRadius: th.radius * 0.9,
                    borderTopLeftRadius: th.radius * 0.3,
                    background: agent
                      ? it.status === "accent"
                        ? mix(th.c.surface, th.c.accent, th.dark ? 0.16 : 0.08)
                        : mix(th.c.surface, th.c.accent, th.dark ? 0.07 : 0.04)
                      : th.dark
                        ? alpha(th.c.ink, 0.055)
                        : th.c.surface2,
                    border: `1px solid ${agent && it.status === "accent" ? alpha(th.c.accent, 0.45) : th.c.line}`,
                    boxShadow: lift > 0 ? th.shadow.lift : undefined,
                  })}
                />
                {g.meta ? (
                  <div style={abs(g.meta, { display: "flex", alignItems: "center", gap: l.px * 0.4 })}>
                    <span style={typeStyle(th, "label", { color: agent ? (th.dark ? mix(th.c.accent, "#FFFFFF", 0.3) : mix(th.c.accent, "#000000", 0.15)) : th.c.ink2, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>
                      {author}
                    </span>
                  </div>
                ) : null}
                <div style={abs(g.text!)}>
                  <span style={{ ...typeStyle(th, "body", { color: th.c.ink }), ...clampLines(g.lines) }}>{it.label}</span>
                </div>
              </div>
            );
          })}
          {geo.search ? (
            <div style={{ position: "absolute", left: 0, top: 0, ...appear(frame, headerAt, th) }}>
              <SearchField r={geo.search} state={state} placeholder={`Message ${screen.appName}`} pressed={pressOn("search")} />
              <div
                style={{
                  position: "absolute",
                  left: geo.search.x + geo.search.w - geo.search.h * 0.82 - geo.search.h * 0.09,
                  top: geo.search.y + geo.search.h * 0.09,
                  width: geo.search.h * 0.82,
                  height: geo.search.h * 0.82,
                  borderRadius: "50%",
                  background: th.c.accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="arrowUp" size={l.px * 1.05} color={th.c.accentInk} stroke={2.6} />
              </div>
            </div>
          ) : null}
        </>
      );
      break;
    case "editor":
      body = (
        <>
          {geo.toolbar ? (
            <div style={abs(geo.toolbar, { display: "flex", alignItems: "center", gap: l.px * 1.2, borderBottom: `1px solid ${th.c.line}`, ...appear(frame, headerAt, th) })}>
              {(["type", "pencil", "file", "share"] as const).map((n) => (
                <Icon key={n} name={n} size={l.px * 1.1} color={th.c.muted} />
              ))}
              <div style={{ flex: 1 }} />
              <span style={typeStyle(th, "label", { color: th.c.muted, whiteSpace: "nowrap" })}>
                <Icon name="clock" size={l.px * 0.95} color={th.c.muted} style={{ display: "inline-block", verticalAlign: "-0.15em", marginRight: l.px * 0.35 }} />
                Saved
              </span>
            </div>
          ) : null}
          {geo.items.map((g, i) => {
            const it = screen.items[i]!;
            const callout = i === 0 || it.status === "accent";
            const citation = it.value === null && it.status === "neutral";
            const lift = liftOf(it.id);
            const s = sel(it.id);
            return (
              <div key={it.id} style={{ position: "absolute", left: 0, top: 0, width: geo.w, height: geo.h, ...itemStyle(i, it.id) }}>
                {callout && !citation ? (
                  <div
                    style={abs(g.rect, {
                      borderRadius: th.radius * 0.7,
                      background: mix(th.c.surface, th.c.accent, th.dark ? 0.12 + lift * 0.06 : 0.06 + lift * 0.04),
                      border: `1px solid ${alpha(th.c.accent, 0.3 + lift * 0.3)}`,
                      boxShadow: lift > 0 ? th.shadow.lift : undefined,
                    })}
                  >
                    <div style={{ position: "absolute", left: th.sp(1.25), top: th.sp(1.5), bottom: th.sp(1.5), width: 3 * th.s, borderRadius: 2, background: th.c.accent }} />
                  </div>
                ) : s > 0 ? (
                  <div style={abs(g.rect, { borderRadius: th.radius * 0.5, background: alpha(th.c.accent, 0.08 * s) })} />
                ) : null}
                {citation ? (
                  <div style={{ position: "absolute", left: g.rect.x, top: g.rect.y + th.sp(0.75) + (l.px * l.lineHeight - l.px * 1.1) / 2 }}>
                    <Icon name="paperclip" size={l.px * 1.1} color={th.c.muted} />
                  </div>
                ) : !callout ? (
                  <div style={{ position: "absolute", left: g.rect.x, top: g.text!.y + (b.px * b.lineHeight - l.px * 1.35) / 2 }}>
                    <StatusIcon status={it.status} size={l.px * 1.35} />
                  </div>
                ) : null}
                <div style={abs(g.text!)}>
                  <span
                    style={{
                      ...(citation
                        ? typeStyle(th, "label", { color: th.c.muted })
                        : typeStyle(th, "body", { color: th.c.ink, fontWeight: callout ? 600 : th.type.body.weight })),
                      ...clampLines(g.lines),
                    }}
                  >
                    {it.label}
                  </span>
                </div>
                {g.meta && it.value ? (
                  <div style={abs(g.meta, { display: "flex", alignItems: "center", justifyContent: "flex-end" })}>
                    <span
                      style={{
                        ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1, whiteSpace: "nowrap" }),
                        height: l.px * 2,
                        padding: `0 ${l.px * 0.8}px`,
                        borderRadius: l.px,
                        display: "inline-flex",
                        alignItems: "center",
                        background: callout ? th.c.accent : th.dark ? alpha(th.c.ink, 0.07) : th.c.surface2,
                        color: callout ? th.c.accentInk : th.c.ink2,
                        overflow: "hidden",
                        maxWidth: g.meta.w,
                      }}
                    >
                      {it.value}
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      );
      break;
    case "kanban":
      body = (
        <>
          {geo.columns.map((c, ci) => (
            <div key={ci} style={{ position: "absolute", left: 0, top: 0, ...appear(frame, headerAt + ci * 2, th) }}>
              <div style={{ position: "absolute", left: c.rect.x, top: c.rect.y, width: c.rect.w, display: "flex", alignItems: "center", gap: l.px * 0.5 }}>
                <span style={typeStyle(th, "label", { color: th.c.ink2, fontWeight: 600, whiteSpace: "nowrap" })}>{c.title}</span>
                <span style={typeStyle(th, "label", { color: th.c.muted, fontVariantNumeric: "tabular-nums" })}>{c.count}</span>
              </div>
            </div>
          ))}
          {geo.items.map((g, i) => {
            const it = screen.items[i]!;
            const { status } = effectiveStatus(it, state);
            const lift = liftOf(it.id);
            const s = sel(it.id);
            const focus = status === "accent";
            return (
              <div key={it.id} style={{ position: "absolute", left: 0, top: 0, width: geo.w, height: geo.h, ...itemStyle(i, it.id) }}>
                <div
                  style={abs(g.rect, {
                    borderRadius: th.radius * 0.8,
                    background: focus ? mix(th.c.surface, th.c.accent, th.dark ? 0.1 : 0.05) : th.dark ? mix(th.c.surface, th.c.ink, 0.04) : th.c.surface,
                    border: `1px solid ${focus || s > 0 ? alpha(th.c.accent, 0.45) : th.c.line}`,
                    boxShadow: lift > 0 ? th.shadow.lift : th.dark ? `0 ${4 * th.s}px ${12 * th.s}px rgba(0,0,0,0.25)` : `0 ${3 * th.s}px ${10 * th.s}px ${alpha("#1A1A2E", 0.06)}`,
                  })}
                />
                <div style={abs(g.text!)}>
                  <span style={{ ...typeStyle(th, "body", { color: th.c.ink }), ...clampLines(g.lines) }}>{it.label}</span>
                </div>
                {g.meta && it.value ? (
                  <div style={abs(g.meta, { display: "flex", alignItems: "center", gap: l.px * 0.5 })}>
                    <Avatar name={it.value.split(",")[0] ?? it.value} size={g.meta.h} />
                    <span style={typeStyle(th, "label", { color: th.c.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flex: 1 })}>{it.value}</span>
                    <StatusIcon status={status} size={l.px * 1.2} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      );
      break;
    case "dashboard":
      body = (
        <>
          {geo.items.map((g, i) => {
            const it = screen.items[i]!;
            const { status } = effectiveStatus(it, state);
            const lift = liftOf(it.id);
            const s = sel(it.id);
            const col = statusColor(th, status);
            const strong = status === "accent" || status === "warn";
            return (
              <div key={it.id} style={{ position: "absolute", left: 0, top: 0, width: geo.w, height: geo.h, ...itemStyle(i, it.id) }}>
                <div
                  style={abs(g.rect, {
                    borderRadius: th.radius * 0.8,
                    background: th.dark ? alpha(th.c.ink, 0.04) : th.c.surface2,
                    border: `1px solid ${s > 0 || lift > 0 ? alpha(th.c.accent, 0.5) : th.c.line}`,
                    boxShadow: lift > 0 ? th.shadow.lift : undefined,
                  })}
                />
                <div style={abs(g.meta!)}>
                  <span style={{ ...typeStyle(th, "label", { color: th.c.muted }), ...clampLines(g.lines) }}>{it.label}</span>
                </div>
                <div style={abs(g.text!, { display: "flex", alignItems: "center", gap: l.px * 0.5 })}>
                  <span style={typeStyle(th, "body", { color: strong ? col : th.c.ink, fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" })}>{it.value ?? ""}</span>
                  {status !== "neutral" ? <StatusIcon status={status} size={l.px * 1.15} /> : null}
                </div>
              </div>
            );
          })}
          {geo.chart && screen.chart ? (
            <div style={{ position: "absolute", left: 0, top: 0, ...appear(frame, sched.chart?.start ?? headerAt, th) }}>
              <div style={abs(geo.chart, { borderRadius: th.radius * 0.8, border: `1px solid ${th.c.line}`, background: th.dark ? alpha(th.c.ink, 0.025) : th.c.surface })} />
              <LineChart r={geo.chart} data={screen.chart} p={chartP} uid={`${uid}-lc`} />
            </div>
          ) : null}
        </>
      );
      break;
    case "analytics": {
      const nums = screen.items.map((it) => parseNumber(it.value));
      const maxN = Math.max(1, ...nums.map((x) => x ?? 0));
      body = (
        <>
          {geo.chart && screen.chart ? (
            <div style={{ position: "absolute", left: 0, top: 0, ...appear(frame, sched.chart?.start ?? headerAt, th) }}>
              <div style={abs(geo.chart, { borderRadius: th.radius * 0.8, border: `1px solid ${th.c.line}`, background: th.dark ? alpha(th.c.ink, 0.025) : th.c.surface })} />
              <BarChart r={geo.chart} data={screen.chart} p={chartP} />
            </div>
          ) : null}
          {geo.items.map((g, i) => {
            const it = screen.items[i]!;
            const { status } = effectiveStatus(it, state);
            const lift = liftOf(it.id);
            const s = sel(it.id);
            const frac = nums[i] !== null ? Math.max(0.04, nums[i]! / maxN) : 1;
            const grow = ramp(frame, [itemAt(i) + 2, itemAt(i) + 22], [0, 1], ease.out);
            const barCol = status === "warn" ? th.c.warn : status === "accent" ? th.c.accent : alpha(th.c.accent, th.dark ? 0.55 : 0.5);
            return (
              <div key={it.id} style={{ position: "absolute", left: 0, top: 0, width: geo.w, height: geo.h, ...itemStyle(i, it.id) }}>
                {s > 0 || lift > 0 ? (
                  <div style={abs(g.rect, { borderRadius: th.radius * 0.6, background: mix(th.c.surface, th.c.accent, 0.07), border: `1px solid ${alpha(th.c.accent, 0.35)}`, boxShadow: lift > 0 ? th.shadow.lift : undefined })} />
                ) : null}
                <div style={abs(g.text!)}>
                  <span style={{ ...typeStyle(th, "body", { color: th.c.ink }), ...clampLines(g.lines) }}>{it.label}</span>
                </div>
                <div style={abs(g.meta!, { display: "flex", alignItems: "center", justifyContent: "flex-end" })}>
                  <span style={typeStyle(th, "body", { color: status === "warn" ? th.c.warn : th.c.ink, fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" })}>{it.value ?? ""}</span>
                </div>
                <div style={abs(g.bar!, { borderRadius: g.bar!.h, background: th.dark ? alpha(th.c.ink, 0.06) : alpha(th.c.ink, 0.06), overflow: "hidden" })}>
                  <div style={{ width: `${frac * grow * 100}%`, height: "100%", borderRadius: g.bar!.h, background: barCol }} />
                </div>
              </div>
            );
          })}
        </>
      );
      break;
    }
  }

  const search = screen.kind !== "chat" && geo.search;
  return (
    <div
      style={{
        position: "relative",
        width: geo.w,
        height: geo.h,
        borderRadius: th.radius * 1.2,
        background: th.c.surface,
        border: `1px solid ${th.c.lineStrong}`,
        boxShadow: th.shadow.window,
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      <Chrome screen={screen} geo={geo} />
      <Sidebar screen={screen} geo={geo} frame={frame} at={sched.screenFrame} state={state} />
      <div style={{ position: "absolute", left: 0, top: 0, ...appear(frame, headerAt, th) }}>
        <div style={abs(geo.title, { display: "flex", alignItems: "center" })}>
          <span style={{ ...typeStyle(th, "body", { color: th.c.ink, fontWeight: 600 }), ...clampLines(geo.titleLines) }}>{screen.title}</span>
        </div>
        {search ? <SearchField r={geo.search!} state={state} placeholder="Search" pressed={pressOn("search")} /> : null}
        {geo.primary && screen.primary ? (
          <div style={abs(geo.primary, { display: "flex", alignItems: "center", justifyContent: "flex-end" })}>
            <Button label={screen.primary} height={geo.primary.h} press={pressOn("primary")} glow={state.primaryDone ?? 0} style={{ width: "100%" }} />
          </div>
        ) : null}
        {geo.primary && (state.primaryDone ?? 0) > 0 ? (
          <div style={{ position: "absolute", left: geo.primary.x + geo.primary.w - l.px * 1.1, top: geo.primary.y - l.px * 0.5 }}>
            <Check size={l.px * 1.6} frame={state.primaryDone! * 10} at={0} color={th.c.good} />
          </div>
        ) : null}
      </div>
      {state.lift && !state.lift.copy && state.lift.p > 0
        ? (() => {
            const g = geo.items.find((i) => i.id === state.lift!.id);
            if (!g) return null;
            const p = state.lift!.p;
            return (
              <div
                style={abs(g.rect, {
                  borderRadius: th.radius * 0.8,
                  background: th.dark ? alpha("#000000", 0.28 * p) : alpha(th.c.ink, 0.045 * p),
                  boxShadow: `inset 0 ${3 * th.s}px ${10 * th.s}px ${alpha("#000000", (th.dark ? 0.45 : 0.08) * p)}`,
                  border: `1px dashed ${alpha(th.c.ink, 0.12 * p)}`,
                })}
              />
            );
          })()
        : null}
      {body}
    </div>
  );
};

/**
 * An item lifted out of the window toward the camera: a clipped copy of the same renderer,
 * scaled up and raised with a depth shadow. Render it as a sibling right after <ScreenView>
 * (same coordinate space), so it can extend beyond the window edges.
 */
export const LiftedItem: React.FC<{
  screen: Screen;
  geo: ScreenGeo;
  frame: number;
  sched: ScreenSchedule;
  state?: ScreenState;
  uid: string;
  id: string;
  p: number;
}> = ({ screen, geo, frame, sched, state = {}, uid, id, p }) => {
  const th = useTheme();
  const it = geo.items.find((i) => i.id === id);
  if (!it || p <= 0) return null;
  const r = it.rect;
  const rad = th.radius * 0.8;
  const scale = 1 + 0.05 * p;
  const dy = -th.sp(1.5) * p;
  const clip = `inset(${r.y}px ${geo.w - r.x - r.w}px ${geo.h - r.y - r.h}px ${r.x}px round ${rad}px)`;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: geo.w,
        height: geo.h,
        transformOrigin: `${r.x + r.w / 2}px ${r.y + r.h / 2}px`,
        transform: `translateY(${dy}px) scale(${scale})`,
        pointerEvents: "none",
      }}
    >
      <div style={abs(r, { borderRadius: rad, boxShadow: th.shadow.lift, opacity: p })} />
      <div style={{ position: "absolute", inset: 0, clipPath: clip }}>
        <ScreenView screen={screen} geo={geo} frame={frame} sched={sched} state={{ ...state, lift: { id, p, copy: true } }} uid={`${uid}-lift`} />
      </div>
      <div style={abs(r, { borderRadius: rad, border: `1px solid ${alpha(th.c.accent, 0.55 * p)}`, boxShadow: `0 0 ${30 * th.s * p}px ${alpha(th.c.accent, 0.18 * p)}` })} />
    </div>
  );
};
