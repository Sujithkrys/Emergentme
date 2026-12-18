/**
 * Screen geometry. One pure layout function per Screen.kind computes every rect the renderer draws,
 * so anchors (primary, search, nav:i, item:id) are the real centre points of what is on screen.
 *
 * Coordinates from layoutScreen() are local to the window's top-left. computeAnchors() offsets them
 * by the box position, giving positions in the scene's coordinate space for the Cursor.
 */
import { SEARCH_KINDS, type Screen } from "@mintframe/spec";
import { lineCount, measureText } from "../../core/measure";
import { measureStyle, type Theme } from "../../core/theme";
import type { Rect } from "../../core/layout";

export interface ScreenBox extends Rect {
  theme: Theme;
}

export interface ItemGeo {
  id: string;
  rect: Rect;
  /** Label lines the renderer allows (line clamp). */
  lines: number;
  /** kind-specific extras */
  column?: number;
  meta?: Rect;
  text?: Rect;
  bar?: Rect;
  agent?: boolean;
}

export interface ScreenGeo {
  w: number;
  h: number;
  chromeH: number;
  sidebar: Rect | null;
  /** Icon-only rail (narrow windows). */
  rail: boolean;
  nav: Rect[];
  main: Rect;
  pad: number;
  title: Rect;
  titleLines: number;
  search: Rect | null;
  primary: Rect | null;
  body: Rect;
  items: ItemGeo[];
  chart: Rect | null;
  toolbar: Rect | null;
  columns: { rect: Rect; title: string; count: number }[];
  ctrlH: number;
  /** Natural (minimum comfortable) height for this width. */
  natural: number;
}

export const KANBAN_COLUMNS = ["To do", "Next", "Later"];

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Agent / product messages in a chat: authored by the app, or marked accent/good. */
export function isAgentMessage(screen: Screen, value: string | null, status: string): boolean {
  if (value && value.toLowerCase().includes(screen.appName.toLowerCase())) return true;
  return status === "accent";
}

function metrics(th: Theme) {
  const b = th.type.body;
  const l = th.type.label;
  return {
    b,
    l,
    bodyLH: b.px * b.lineHeight,
    labelLH: l.px * l.lineHeight,
    pad: th.sp(3.5),
    gap: th.sp(2),
    ctrlH: Math.round(l.px * 2.4),
    body600: measureStyle(th, "body", 600),
    body: measureStyle(th, "body"),
    label: measureStyle(th, "label"),
    label600: measureStyle(th, "label", 600),
  };
}

/**
 * Lay out a screen inside a w x h window. If h is below the natural height, spacing compresses
 * (callers should scale the whole window instead; see screenNaturalHeight()).
 */
export function layoutScreen(screen: Screen, w: number, hIn: number | null, th: Theme): ScreenGeo {
  const m = metrics(th);
  const chromeH = Math.round(m.l.px * 2.6);
  const navItems = screen.nav ?? [];
  // sidebar / rail
  let sidebar: Rect | null = null;
  let rail = false;
  const nav: Rect[] = [];
  if (navItems.length) {
    const widest = Math.max(...navItems.map((n) => measureText(n, m.label)));
    const full = Math.min(w * 0.3, widest + m.l.px * 4.2);
    rail = w < m.b.px * 26 || full > w * 0.3;
    const sw = rail ? m.l.px * 3.6 : Math.max(full, m.l.px * 9);
    sidebar = { x: 0, y: chromeH, w: sw, h: 0 };
    const rowH = m.l.px * 2.5;
    navItems.forEach((_, i) => nav.push({ x: m.l.px * 0.5, y: chromeH + th.sp(2.5) + i * (rowH + th.sp(0.5)), w: sw - m.l.px, h: rowH }));
  }
  const mainX = sidebar ? sidebar.w : 0;
  const mainW = w - mainX;
  const pad = m.pad;
  const avail = mainW - pad * 2;
  const top = chromeH + pad;

  // ---------------- header
  const hasSearch = SEARCH_KINDS.includes(screen.kind) && screen.kind !== "chat";
  const titleW = measureText(screen.title, m.body600);
  const primaryW = screen.primary ? measureText(screen.primary, m.label600) + m.ctrlH * 1.05 : 0;
  const searchWide = m.l.px * 12;
  const gapH = th.sp(2);
  let title: Rect;
  let titleLines = 1;
  let search: Rect | null = null;
  let primary: Rect | null = null;
  let headerH: number;
  const wideNeed = titleW + (hasSearch ? gapH + searchWide : 0) + (screen.primary ? gapH + primaryW : 0);
  if (wideNeed <= avail) {
    headerH = Math.max(m.bodyLH, m.ctrlH);
    title = { x: mainX + pad, y: top + (headerH - m.bodyLH) / 2, w: titleW + 4, h: m.bodyLH };
    let right = mainX + pad + avail;
    if (screen.primary) {
      primary = { x: right - primaryW, y: top + (headerH - m.ctrlH) / 2, w: primaryW, h: m.ctrlH };
      right -= primaryW + gapH;
    }
    if (hasSearch) search = { x: right - searchWide, y: top + (headerH - m.ctrlH) / 2, w: searchWide, h: m.ctrlH };
  } else if (!hasSearch && screen.primary) {
    const titleAvail = avail - primaryW - gapH;
    const lines = lineCount(screen.title, titleAvail, m.body600);
    if (lines <= 2 && titleAvail > m.b.px * 5) {
      titleLines = lines;
      headerH = Math.max(lines * m.bodyLH, m.ctrlH);
      title = { x: mainX + pad, y: top + (headerH - lines * m.bodyLH) / 2, w: titleAvail, h: lines * m.bodyLH };
      primary = { x: mainX + pad + avail - primaryW, y: top + (headerH - m.ctrlH) / 2, w: primaryW, h: m.ctrlH };
    } else {
      titleLines = Math.min(2, lineCount(screen.title, avail, m.body600));
      const row1 = titleLines * m.bodyLH;
      title = { x: mainX + pad, y: top, w: avail, h: row1 };
      primary = { x: mainX + pad, y: top + row1 + th.sp(1.5), w: primaryW, h: m.ctrlH };
      headerH = row1 + th.sp(1.5) + m.ctrlH;
    }
  } else {
    titleLines = Math.min(2, lineCount(screen.title, avail, m.body600));
    const row1 = titleLines * m.bodyLH;
    title = { x: mainX + pad, y: top, w: avail, h: row1 };
    headerH = row1;
    if (hasSearch || screen.primary) {
      const y2 = top + row1 + th.sp(1.5);
      let right = mainX + pad + avail;
      if (screen.primary) {
        primary = { x: right - primaryW, y: y2, w: primaryW, h: m.ctrlH };
        right -= primaryW + gapH;
      }
      if (hasSearch) search = { x: mainX + pad, y: y2, w: right - (mainX + pad), h: m.ctrlH };
      headerH = row1 + th.sp(1.5) + m.ctrlH;
    }
  }

  const bodyTop = top + headerH + th.sp(3);
  const bodyW = avail;
  const bodyX = mainX + pad;

  // ---------------- body (natural heights first)
  const items: ItemGeo[] = [];
  let chart: Rect | null = null;
  let toolbar: Rect | null = null;
  const columns: ScreenGeo["columns"] = [];
  let natural = 0;
  const n = screen.items.length;

  const layoutBody = (availH: number | null) => {
    items.length = 0;
    columns.length = 0;
    chart = null;
    toolbar = null;
    const B = { x: bodyX, y: bodyTop, w: bodyW };
    switch (screen.kind) {
      case "table": {
        const icon = m.l.px * 1.35;
        const valW = Math.min(bodyW * 0.42, Math.max(0, ...screen.items.map((it) => (it.value ? measureText(it.value, m.body600) : 0))));
        const labelW = bodyW - icon - th.sp(2) * 2 - th.sp(2) - valW;
        const lines = Math.min(2, Math.max(1, ...screen.items.map((it) => lineCount(it.label, labelW, m.body))));
        const basePad = m.b.px * 0.55;
        const contentH = lines * m.bodyLH;
        let padY = basePad;
        const nat = n * (contentH + 2 * basePad);
        if (availH !== null && availH > nat) padY = Math.min(basePad * 1.7, basePad + (availH - nat) / (2 * n));
        if (availH !== null && availH < nat) padY = Math.max(m.b.px * 0.2, basePad - (nat - availH) / (2 * n));
        const rowH = contentH + 2 * padY;
        screen.items.forEach((it, i) => {
          items.push({
            id: it.id,
            rect: { x: B.x - th.sp(1.5), y: B.y + i * rowH, w: B.w + th.sp(3), h: rowH },
            lines,
            text: { x: B.x + icon + th.sp(2), y: B.y + i * rowH + padY, w: labelW, h: contentH },
            meta: { x: B.x + B.w - valW, y: B.y + i * rowH + padY, w: valW, h: contentH },
          });
        });
        natural = bodyTop + nat + pad;
        break;
      }
      case "chat": {
        const inputH = Math.round(m.ctrlH * 1.2);
        const avatar = m.l.px * 2.3;
        const bubbleMax = Math.min(bodyW - avatar - th.sp(2), bodyW * 0.84);
        const bubblePadX = m.b.px * 0.6;
        const bubblePadY = m.b.px * 0.45;
        const heights = screen.items.map((it) => {
          const lines = Math.min(3, lineCount(it.label, bubbleMax - 2 * bubblePadX, m.body));
          return { lines, h: (it.value ? m.labelLH + th.sp(0.75) : 0) + lines * m.bodyLH + 2 * bubblePadY };
        });
        const gap = th.sp(2);
        const msgsH = sum(heights.map((x) => x.h)) + gap * (n - 1);
        const nat = msgsH + gap * 1.5 + inputH;
        const H = availH ?? nat;
        const inputY = B.y + Math.max(nat, H) - inputH;
        search = { x: B.x, y: inputY, w: B.w, h: inputH };
        let y = inputY - gap * 1.5 - msgsH;
        screen.items.forEach((it, i) => {
          const hh = heights[i]!;
          const agent = isAgentMessage(screen, it.value, it.status);
          const textW = Math.min(bubbleMax - 2 * bubblePadX, Math.max(...[it.label].map((t) => measureText(t, m.body))) + 2);
          const metaW = it.value ? measureText(it.value, m.label600) : 0;
          const bw = Math.min(bubbleMax, Math.max(textW, metaW) + 2 * bubblePadX);
          const rect = { x: B.x + avatar + th.sp(2), y, w: bw, h: hh.h };
          items.push({
            id: it.id,
            rect,
            lines: hh.lines,
            agent,
            meta: it.value ? { x: rect.x + bubblePadX, y: rect.y + bubblePadY, w: bw - 2 * bubblePadX, h: m.labelLH } : undefined,
            text: {
              x: rect.x + bubblePadX,
              y: rect.y + bubblePadY + (it.value ? m.labelLH + th.sp(0.75) : 0),
              w: bw - 2 * bubblePadX,
              h: hh.lines * m.bodyLH,
            },
          });
          y += hh.h + gap;
        });
        natural = bodyTop + nat + pad;
        break;
      }
      case "editor": {
        const tbH = Math.round(m.ctrlH * 0.95);
        toolbar = { x: B.x, y: B.y, w: B.w, h: tbH };
        let y = B.y + tbH + th.sp(2.5);
        const icon = m.l.px * 1.35;
        const valMax = bodyW * 0.32;
        screen.items.forEach((it, i) => {
          const callout = i === 0 || it.status === "accent";
          const citation = it.value === null && it.status === "neutral";
          if (citation) {
            const lines = Math.min(2, lineCount(it.label, bodyW - icon - th.sp(1.5), m.label));
            const h = lines * m.labelLH + th.sp(1.5);
            items.push({ id: it.id, rect: { x: B.x, y, w: B.w, h }, lines, text: { x: B.x + icon + th.sp(1.5), y: y + th.sp(0.75), w: bodyW - icon - th.sp(1.5), h: lines * m.labelLH } });
            y += h + th.sp(1);
          } else if (callout) {
            const valW = it.value ? Math.min(valMax, measureText(it.value, m.label600) + m.l.px * 1.6) : 0;
            const tw = bodyW - th.sp(3) - (valW ? valW + th.sp(2) : 0) - th.sp(2);
            const lines = Math.min(2, lineCount(it.label, tw, m.body600));
            const h = lines * m.bodyLH + th.sp(4);
            items.push({
              id: it.id,
              rect: { x: B.x, y, w: B.w, h },
              lines,
              text: { x: B.x + th.sp(3), y: y + th.sp(2), w: tw, h: lines * m.bodyLH },
              meta: valW ? { x: B.x + B.w - valW - th.sp(2), y: y + (h - m.l.px * 2) / 2, w: valW, h: m.l.px * 2 } : undefined,
            });
            y += h + th.sp(2);
          } else {
            const valW = it.value ? Math.min(valMax, measureText(it.value, m.label600) + m.l.px * 1.6) : 0;
            const tw = bodyW - icon - th.sp(2) - (valW ? valW + th.sp(2) : 0);
            const lines = Math.min(2, lineCount(it.label, tw, m.body));
            const h = lines * m.bodyLH + th.sp(2);
            items.push({
              id: it.id,
              rect: { x: B.x, y, w: B.w, h },
              lines,
              text: { x: B.x + icon + th.sp(2), y: y + th.sp(1), w: tw, h: lines * m.bodyLH },
              meta: valW ? { x: B.x + B.w - valW, y: y + (h - m.l.px * 2) / 2, w: valW, h: m.l.px * 2 } : undefined,
            });
            y += h + th.sp(1);
          }
        });
        natural = y + pad;
        break;
      }
      case "kanban": {
        const nCols = Math.max(1, Math.min(n, bodyW > m.b.px * 24 ? 3 : 2));
        const gap = th.sp(2);
        const colW = (bodyW - gap * (nCols - 1)) / nCols;
        const headH = m.labelLH + th.sp(1.5);
        const cardPad = m.b.px * 0.55;
        const avatar = m.l.px * 2.1;
        const colY = Array.from({ length: nCols }, () => B.y + headH);
        const counts = Array.from({ length: nCols }, () => 0);
        screen.items.forEach((it, i) => {
          const col = i % nCols;
          counts[col]!++;
          const lines = Math.min(3, lineCount(it.label, colW - 2 * cardPad - th.sp(0.5), m.body));
          const h = cardPad * 2 + lines * m.bodyLH + (it.value ? th.sp(1.5) + avatar : 0);
          const x = B.x + col * (colW + gap);
          const rect = { x, y: colY[col]!, w: colW, h };
          items.push({
            id: it.id,
            rect,
            lines,
            column: col,
            text: { x: x + cardPad, y: rect.y + cardPad, w: colW - 2 * cardPad, h: lines * m.bodyLH },
            meta: it.value ? { x: x + cardPad, y: rect.y + cardPad + lines * m.bodyLH + th.sp(1.5), w: colW - 2 * cardPad, h: avatar } : undefined,
          });
          colY[col]! += h + gap;
        });
        const maxY = Math.max(...colY) - gap;
        for (let c = 0; c < nCols; c++) {
          columns.push({ rect: { x: B.x + c * (colW + gap), y: B.y, w: colW, h: maxY - B.y }, title: KANBAN_COLUMNS[c] ?? "", count: counts[c]! });
        }
        natural = maxY + pad;
        break;
      }
      case "dashboard": {
        const cols = Math.max(1, Math.min(n, bodyW > m.l.px * 46 ? 4 : 2));
        const rows = Math.ceil(n / cols);
        const gap = th.sp(2);
        const tileW = (bodyW - gap * (cols - 1)) / cols;
        const tPad = m.b.px * 0.55;
        const labelLines = Math.min(2, Math.max(1, ...screen.items.map((it) => lineCount(it.label, tileW - 2 * tPad, m.label))));
        const tileH = tPad * 2 + labelLines * m.labelLH + th.sp(1) + m.bodyLH;
        const tilesH = rows * tileH + (rows - 1) * gap;
        const minChart = screen.chart ? m.b.px * 5.5 : 0;
        const nat = tilesH + (screen.chart ? gap + minChart : 0);
        const H = availH !== null ? Math.max(availH, nat) : nat;
        screen.items.forEach((it, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = B.x + c * (tileW + gap);
          const y = B.y + r * (tileH + gap);
          items.push({
            id: it.id,
            rect: { x, y, w: tileW, h: tileH },
            lines: labelLines,
            meta: { x: x + tPad, y: y + tPad, w: tileW - 2 * tPad, h: labelLines * m.labelLH },
            text: { x: x + tPad, y: y + tPad + labelLines * m.labelLH + th.sp(1), w: tileW - 2 * tPad, h: m.bodyLH },
          });
        });
        if (screen.chart) chart = { x: B.x, y: B.y + tilesH + gap, w: B.w, h: H - tilesH - gap };
        natural = bodyTop + nat + pad;
        break;
      }
      case "analytics": {
        const gap = th.sp(2);
        const barH = Math.max(4, m.l.px * 0.45);
        const valW = Math.min(bodyW * 0.4, Math.max(0, ...screen.items.map((it) => (it.value ? measureText(it.value, m.body600) : 0))));
        const labelW = bodyW - valW - th.sp(2);
        const lines = Math.min(2, Math.max(1, ...screen.items.map((it) => lineCount(it.label, labelW, m.body))));
        const rowH = lines * m.bodyLH + th.sp(1) + barH + th.sp(1.5);
        const rowsH = n * rowH;
        const minChart = screen.chart ? m.b.px * 5.5 : 0;
        const nat = (screen.chart ? minChart + gap * 1.5 : 0) + rowsH;
        const H = availH !== null ? Math.max(availH, nat) : nat;
        const chartH = screen.chart ? H - rowsH - gap * 1.5 : 0;
        if (screen.chart) chart = { x: B.x, y: B.y, w: B.w, h: chartH };
        const y0 = B.y + (screen.chart ? chartH + gap * 1.5 : 0);
        screen.items.forEach((it, i) => {
          const y = y0 + i * rowH;
          items.push({
            id: it.id,
            rect: { x: B.x - th.sp(1.5), y, w: B.w + th.sp(3), h: rowH - th.sp(0.5) },
            lines,
            text: { x: B.x, y: y + th.sp(0.5), w: labelW, h: lines * m.bodyLH },
            meta: { x: B.x + B.w - valW, y: y + th.sp(0.5), w: valW, h: m.bodyLH },
            bar: { x: B.x, y: y + th.sp(0.5) + lines * m.bodyLH + th.sp(1), w: B.w, h: barH },
          });
        });
        natural = bodyTop + nat + pad;
        break;
      }
    }
  };

  layoutBody(null);
  const nat = natural;
  const h = hIn ?? nat;
  if (hIn !== null) layoutBody(Math.max(0, hIn - bodyTop - pad));
  if (sidebar) sidebar = { ...(sidebar as Rect), h: h - chromeH };
  return {
    w,
    h,
    chromeH,
    sidebar,
    rail,
    nav,
    main: { x: mainX, y: chromeH, w: mainW, h: h - chromeH },
    pad,
    title,
    titleLines,
    search,
    primary,
    body: { x: bodyX, y: bodyTop, w: bodyW, h: h - bodyTop - pad },
    items: items.map((i) => ({ ...i })),
    chart,
    toolbar,
    columns: columns.map((c) => ({ ...c })),
    ctrlH: m.ctrlH,
    natural: nat,
  };
}

/** Natural window height for a given width (callers scale the window if it does not fit). */
export function screenNaturalHeight(screen: Screen, w: number, th: Theme): number {
  return layoutScreen(screen, w, null, th).natural;
}

export const rectCenter = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Rect for an anchor (local window coordinates), or null if the screen has no such anchor. */
export function anchorRect(geo: ScreenGeo, screen: Screen, anchor: string): Rect | null {
  if (anchor === "primary") return geo.primary;
  if (anchor === "search") return geo.search;
  if (anchor.startsWith("nav:")) return geo.nav[Number(anchor.slice(4))] ?? null;
  if (anchor.startsWith("item:")) {
    const id = anchor.slice(5);
    return geo.items.find((i) => i.id === id)?.rect ?? null;
  }
  void screen;
  return null;
}

/**
 * Centre points of every anchor the screen exposes, in the coordinate space of `box`
 * (box.x/box.y is the window's top-left; box.w/box.h its size).
 */
export function computeAnchors(screen: Screen, box: ScreenBox): Record<string, { x: number; y: number }> {
  const geo = layoutScreen(screen, box.w, box.h, box.theme);
  const out: Record<string, { x: number; y: number }> = {};
  const put = (name: string, r: Rect | null) => {
    if (!r) return;
    const c = rectCenter(r);
    out[name] = { x: box.x + c.x, y: box.y + c.y };
  };
  put("primary", geo.primary);
  put("search", geo.search);
  geo.nav.forEach((r, i) => put(`nav:${i}`, r));
  geo.items.forEach((it) => put(`item:${it.id}`, it.rect));
  return out;
}
