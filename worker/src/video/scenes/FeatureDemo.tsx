/**
 * feature-demo: the cursor drives the product. The window rises in (screenFrame); the cursor fades
 * in (cursorIn) and travels to each action's anchor, arriving on its beat (arrive). Clicks squash
 * and ripple (press/release), typing fills the search field (charFrames), highlights ring the
 * target with a callout (highlightFrame), and the zoom-punch lands on the key action (zoom.peak).
 * Clicking the primary button settles the warn rows to good.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { ActionTiming } from "@mintframe/spec";
import { alpha } from "../core/color";
import { measureText } from "../core/measure";
import { Focus2D } from "../core/Camera";
import { charsVisible, ease, kf, pop, pressCurve, ramp, ripple } from "../core/motion";
import { measureStyle, typeStyle, useTheme } from "../core/theme";
import type { Rect } from "../core/layout";
import { Cursor, cursorAt, type Waypoint } from "../kit/Cursor";
import { Icon } from "../kit/icons";
import { anchorRect, rectCenter } from "../kit/screens/layout";
import { ScreenView, type ScreenState } from "../kit/screens/Screen";
import { Headline, headlineSplit, useFilm, type SceneProps } from "./common";
import { placeWindow, toScene } from "./stage";

export const FeatureDemoScene: React.FC<SceneProps<"feature-demo">> = ({ scene, sched }) => {
  const frame = useCurrentFrame();
  const th = useTheme();
  const { layout } = useFilm();
  const screen = scene.props.screen;
  const land = layout.orientation === "landscape";
  const { head, area } = headlineSplit(th, layout, scene.props.headline);
  // Reserve a strip under the window so a callout can sit outside it when every spot inside would
  // cover UI: always on narrow frames, and on wide ones when a headline plus a zoom punch rules out
  // the space above the window (see aboveWindowOk).
  const hasCallout = scene.props.actions.some((a) => a.kind === "highlight" && !!a.text);
  const needStrip = !land || (!!head && !!scene.props.zoom);
  const reserve = needStrip && hasCallout ? th.type.label.px * 2.2 + th.sp(4) : 0;
  const p = placeWindow(th, layout, { ...area, h: area.h - reserve }, screen);
  const sc = sched.screen;
  const enter = pop(frame, sc.screenFrame, th.spring);

  const sceneRect = (anchor: string): Rect | null => {
    const r = anchorRect(p.geo, screen, anchor);
    if (!r) return null;
    const tl = toScene(p, { x: r.x, y: r.y });
    return { x: tl.x, y: tl.y, w: r.w * p.scale, h: r.h * p.scale };
  };
  const target = (anchor: string) => {
    const r = sceneRect(anchor);
    if (!r) return { x: p.x + p.w * p.scale * 0.5, y: p.y + p.h * p.scale * 0.5 };
    // aim slightly left of centre on wide rows so the pointer sits on the content
    const c = rectCenter(r);
    return r.w > r.h * 4 ? { x: r.x + r.w * 0.42, y: c.y } : c;
  };

  // ------------------------------------------------ cursor path
  const rest = toScene(p, { x: p.w * 0.8, y: p.h * 0.9 });
  const pts: Waypoint[] = [{ frame: sched.cursorIn, ...rest }];
  let prev = rest;
  sched.actions.forEach((a, i) => {
    const tg = target(a.target);
    if (a.moveStart > pts[pts.length - 1]!.frame) pts.push({ frame: a.moveStart, ...prev });
    pts.push({ frame: Math.max(a.arrive, pts[pts.length - 1]!.frame + 1), ...tg });
    prev = tg;
    // After a click, nudge the pointer down-right off the label so it never hides it (hero stills
    // are taken while the zoom holds on this action).
    const next = sched.actions[i + 1];
    const parkAt = (a.release ?? a.arrive) + 8;
    if (a.kind === "click" && (!next || next.moveStart > parkAt + 2)) {
      const r = sceneRect(a.target);
      const off = Math.max(th.sp(1.5), (r?.h ?? th.sp(4)) * 0.6);
      const park = { x: tg.x + off, y: tg.y + off };
      pts.push({ frame: Math.max(parkAt, pts[pts.length - 1]!.frame + 1), ...park });
      prev = park;
    }
  });
  const cur = cursorAt(frame, pts, 0.1);
  const curOpacity = ramp(frame, [sched.cursorIn, sched.cursorIn + 6], [0, 1], ease.out);

  // ------------------------------------------------ UI state from the action timings
  const state: ScreenState = { flip: {} };
  let pressAmt = 0;
  let pressAnchor = "";
  let rip = 0;
  let typedAction: ActionTiming | null = null;
  sched.actions.forEach((a, i) => {
    if (a.press !== null && a.release !== null) {
      const amt = pressCurve(frame, a.press, a.release);
      if (amt > pressAmt) {
        pressAmt = amt;
        pressAnchor = a.target;
      }
      rip = Math.max(rip, ripple(frame, a.press, 16));
    }
    if (a.kind === "click" && a.press !== null && frame >= a.press) {
      if (a.target.startsWith("item:")) state.selected = { id: a.target.slice(5), at: a.press };
      if (a.target.startsWith("nav:")) state.activeNav = Number(a.target.slice(4));
      if (a.target === "primary" && a.release !== null) {
        state.primaryDone = ramp(frame, [a.release, a.release + 10], [0, 1], ease.out);
        let k = 0;
        for (const it of screen.items) {
          if (it.status === "warn") {
            state.flip![it.id] = ramp(frame, [a.release + 2 + k * 2, a.release + 8 + k * 2], [0, 1], ease.inOut);
            k++;
          }
        }
      }
    }
    if (a.kind === "type" && a.press !== null && frame >= a.press) typedAction = a;
    void i;
  });
  if (pressAmt > 0) state.press = { anchor: pressAnchor, amount: pressAmt };
  if (typedAction) {
    const a = typedAction as ActionTiming;
    const src = scene.props.actions.find((x) => x.beat === a.beat && x.kind === "type");
    const text = src?.text ?? "";
    const next = sched.actions.find((x) => x.arrive > a.arrive);
    const typing = frame <= a.end;
    state.typed = {
      text,
      visible: charsVisible(a.charFrames, frame),
      focus: ramp(frame, [a.press!, a.press! + 5], [0, 1], ease.out) * (next ? ramp(frame, [next.moveStart, next.moveStart + 8], [1, 0.35]) : 1),
      caret: typing || (!next || frame < next.moveStart ? Math.floor(frame / 9) % 2 === 0 : false),
    };
  }

  // ------------------------------------------------ zoom punch
  const z = sched.zoom;
  const Z = land ? 1.2 : 1.14;
  const zoomScale = z ? kf(frame, [z.inStart, z.peak, z.outStart, z.outEnd], [1, Z, Z, 1], ease.inOut) : 1;
  // Zoom around a point between the window centre and the anchor: the anchor grows toward the
  // viewer while most of the window stays in frame.
  const wc = { x: p.x + (p.w * p.scale) / 2, y: p.y + (p.h * p.scale) / 2 };
  const za = z ? target(z.anchor) : wc;
  const zoomFocus = { x: wc.x + (za.x - wc.x) * 0.6, y: wc.y + (za.y - wc.y) * 0.6 };

  // ------------------------------------------------ highlights
  const highlights = sched.actions
    .map((a, i) => ({ a, src: scene.props.actions[i]! }))
    .filter(({ a }) => a.kind === "highlight" && a.highlightFrame !== null)
    .map(({ a, src }) => {
      const r = sceneRect(a.target);
      if (!r) return null;
      const hp = ramp(frame, [a.highlightFrame!, a.highlightFrame! + 10], [0, 1], ease.out);
      if (hp <= 0) return null;
      const inflate = th.sp(0.75);
      const ring = { x: r.x - inflate, y: r.y - inflate, w: r.w + inflate * 2, h: r.h + inflate * 2 };
      const text = src.text;
      const l = th.type.label;
      const chipH = l.px * 2.2;
      const chipW = text ? measureText(text, measureStyle(th, "label", 600)) + l.px * 2.8 : 0;
      const c = layout.safe;
      // Place the callout where it covers nothing: above / below the target, else outside the
      // window (above / below it) with a leader line, else above the target.
      const tg = target(a.target);
      const toS = (r: Rect): Rect => {
        const tl = toScene(p, { x: r.x, y: r.y });
        return { x: tl.x, y: tl.y, w: r.w * p.scale, h: r.h * p.scale };
      };
      // The title blocks only where its text runs (one line: measured width; wrapped: full rect).
      const titleRect =
        p.geo.titleLines > 1
          ? p.geo.title
          : { ...p.geo.title, w: Math.min(p.geo.title.w, measureText(screen.title, measureStyle(th, "body", 600)) * 1.06 + th.sp(1)) };
      const blockers: Rect[] = [
        titleRect,
        p.geo.search,
        p.geo.primary,
        p.geo.chart,
        ...p.geo.items.filter((g) => `item:${g.id}` !== a.target).map((g) => g.rect),
        ...p.geo.columns.map((col) => ({
          x: col.rect.x,
          y: col.rect.y,
          w: Math.min(col.rect.w, measureText(`${col.title}  ${col.count}`, measureStyle(th, "label", 600)) * 1.1 + th.sp(1)),
          h: th.type.label.px * 1.6,
        })),
      ]
        .filter((r): r is Rect => !!r)
        .map(toS);
      if (head) blockers.push(head);
      const chartRect = p.geo.chart ? toS(p.geo.chart) : null;
      const overlaps = (b: Rect, x: number, y: number) => x < b.x + b.w && x + chipW > b.x && y < b.y + b.h && y + chipH > b.y;
      const hits = (x: number, y: number) => blockers.some((b) => overlaps(b, x, y));
      // A chip may sit over a chart (a graphic) when nothing else is free, never over text.
      const hitsText = (x: number, y: number) => blockers.some((b) => b !== chartRect && overlaps(b, x, y));
      const winTop = p.y;
      const winBottom = p.y + p.h * p.scale;
      const winLeft = p.x;
      const winRight = p.x + p.w * p.scale;
      const g1 = th.sp(1.25);
      const lw = th.sp(0.75);
      const clampX = (x: number) => Math.max(c.x, Math.min(x, c.x + c.w - chipW));
      const centredX = clampX(tg.x - chipW / 2);
      const inSafe = (x: number, y: number) => x >= c.x && x + chipW <= c.x + c.w && y >= c.y && y + chipH <= c.y + c.h;
      // A leader (chip outside the window) must run where it crosses no text or chart.
      const leaderFor = (y: number): { x: number; y1: number; y2: number } | null => {
        const y1 = y < ring.y ? y + chipH : ring.y + ring.h;
        const y2 = y < ring.y ? ring.y : y;
        const clear = (x: number) => !blockers.some((b) => x + lw > b.x && x - lw < b.x + b.w && y1 < b.y + b.h && y2 > b.y);
        const lx = [0.5, 0.6, 0.4, 0.7, 0.3, 0.8, 0.2, 0.9, 0.1].map((f) => ring.x + ring.w * f).find(clear);
        return lx === undefined ? null : { x: lx, y1, y2 };
      };
      type Spot = { x: number; y: number; leader: { x: number; y1: number; y2: number } | null };
      const ringMidY = ring.y + ring.h / 2 - chipH / 2;
      const spots: (() => Spot | null)[] = [
        // right next to the target: above, below, then beside it (inside the window)
        () => ({ x: centredX, y: ring.y - chipH - g1, leader: null }),
        () => ({ x: centredX, y: ring.y + ring.h + g1, leader: null }),
        () => (ring.x + ring.w + g1 + chipW <= winRight ? { x: ring.x + ring.w + g1, y: ringMidY, leader: null } : null),
        () => (ring.x - g1 - chipW >= winLeft ? { x: ring.x - g1 - chipW, y: ringMidY, leader: null } : null),
        // outside the window with a leader line, only if the leader crosses nothing
        () => {
          const y = winTop - chipH - th.sp(2);
          const leader = leaderFor(y);
          return leader ? { x: clampX(leader.x - chipW / 2), y, leader } : null;
        },
        () => {
          const y = winBottom + th.sp(2);
          const leader = leaderFor(y);
          return leader ? { x: clampX(leader.x - chipW / 2), y, leader } : null;
        },
      ];
      // The zoom punch scales the window layer (chip included) away from its focus while the window
      // top is only kept below the headline (zoomBounds), so a chip above the window rides up by
      // about (Z - 1) times its distance from it. Reject spots that would reach the headline.
      const aboveWindowOk = (y: number) =>
        !head || !z || y >= winTop || head.y + head.h + th.sp(3) - (winTop - y) * Z >= head.y + head.h + th.sp(1);
      const ok = (k: Spot) => inSafe(k.x, k.y) && aboveWindowOk(k.y);
      let pick: Spot | null = null;
      for (const spot of spots) {
        const k = spot();
        if (k && ok(k) && !hits(k.x, k.y)) {
          pick = k;
          break;
        }
      }
      // Next best: right by the target over a chart, then in free space outside the window (above
      // or below it, no leader line: the matching accent ties chip and ring together).
      const relaxed: Spot[] = [
        { x: centredX, y: ring.y + ring.h + g1, leader: null },
        { x: centredX, y: ring.y - chipH - g1, leader: null },
      ];
      pick ??= relaxed.find((k) => ok(k) && !hitsText(k.x, k.y)) ?? null;
      const outside: Spot[] = [
        { x: centredX, y: winBottom + th.sp(2), leader: null },
        { x: centredX, y: winTop - chipH - th.sp(2), leader: null },
      ];
      pick ??= outside.find((k) => ok(k) && !hits(k.x, k.y)) ?? null;
      // Nothing free at all: sit inside the target's own row, right-aligned.
      pick ??=
        ring.w >= chipW + 2 * g1
          ? { x: ring.x + ring.w - chipW - th.sp(0.75), y: ringMidY, leader: null }
          : { x: centredX, y: ring.y - chipH - g1, leader: null };
      const cx = pick.x;
      const cy = pick.y;
      const leader = pick.leader;
      const cp = pop(frame, a.highlightFrame! + 2, { damping: 14, stiffness: 200, mass: 0.6 });
      return (
        <React.Fragment key={`${a.target}-${a.beat}`}>
          <div
            style={{
              position: "absolute",
              left: ring.x,
              top: ring.y,
              width: ring.w,
              height: ring.h,
              borderRadius: th.radius * 0.8,
              border: `${2.5 * th.s}px solid ${alpha(th.c.accent, 0.95 * hp)}`,
              boxShadow: `0 0 ${28 * th.s * hp}px ${alpha(th.c.accent, 0.4 * hp)}, inset 0 0 ${18 * th.s * hp}px ${alpha(th.c.accent, 0.12 * hp)}`,
              transform: `scale(${1.04 - 0.04 * hp})`,
              opacity: hp,
            }}
          />
          {text && leader ? (
            <div
              style={{
                position: "absolute",
                left: leader.x - th.s,
                top: leader.y1,
                width: Math.max(1.5, 2 * th.s),
                height: Math.max(0, (leader.y2 - leader.y1) * cp),
                background: `linear-gradient(180deg, ${alpha(th.c.accent, 0.9)}, ${alpha(th.c.accent, 0.4)})`,
              }}
            />
          ) : null}
          {text ? (
            <div
              style={{
                position: "absolute",
                left: cx,
                top: cy,
                height: chipH,
                width: chipW,
                borderRadius: chipH / 2,
                background: th.c.accent,
                color: th.c.accentInk,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: l.px * 0.45,
                ...typeStyle(th, "label", { fontWeight: 600, lineHeight: 1, whiteSpace: "nowrap" }),
                boxShadow: `0 ${8 * th.s}px ${24 * th.s}px ${alpha(th.c.accent, 0.35)}`,
                transform: `translateY(${(1 - cp) * 10 * th.s}px) scale(${0.85 + 0.15 * cp})`,
                transformOrigin: "80% 100%",
                opacity: Math.min(1, cp * 1.5),
              }}
            >
              <Icon name="sparkles" size={l.px * 0.95} color={th.c.accentInk} stroke={2.2} />
              {text}
            </div>
          ) : null}
        </React.Fragment>
      );
    });

  // While zoomed, the window (plus the callout strip) stays inside the safe area and clear of the
  // headline; when it cannot grow inside it, the punch stays small (Focus2D minPunch).
  const zTop = head ? head.y + head.h + th.sp(3) : layout.safe.y;
  const zoomBounds = { x: layout.safe.x, y: zTop, w: layout.safe.w, h: layout.safe.y + layout.safe.h - zTop };
  const winCx = p.x + (p.w * p.scale) / 2;
  const winCy = p.y + (p.h * p.scale) / 2;
  return (
    <AbsoluteFill>
      {head ? <Headline text={scene.props.headline} frame={frame} at={sched.headlineFrame} rect={head} /> : null}
      <Focus2D scale={zoomScale} focus={zoomFocus} pull={0.3} width={th.width} height={th.height} keep={{ x: p.x, y: p.y, w: p.w * p.scale, h: p.h * p.scale + reserve }} bounds={zoomBounds} minPunch={1.03}>
        <AbsoluteFill
          style={{
            transformOrigin: `${winCx}px ${winCy}px`,
            transform: `translateY(${(1 - enter) * 80 * th.s}px) scale(${0.93 + 0.07 * enter})`,
            opacity: Math.min(1, enter * 1.6),
          }}
        >
          <div style={{ position: "absolute", left: p.x, top: p.y, transform: `scale(${p.scale})`, transformOrigin: "0 0" }}>
            <ScreenView screen={screen} geo={p.geo} frame={frame} sched={sc} state={state} uid={scene.id} />
          </div>
          {highlights}
          <Cursor x={cur.x} y={cur.y} press={pressAmt} ripple={rip} opacity={curOpacity} />
        </AbsoluteFill>
      </Focus2D>
    </AbsoluteFill>
  );
};
