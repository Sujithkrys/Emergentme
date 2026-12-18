/**
 * Responsive layout: orientation, safe zones and the content rectangle every scene lays out in.
 * 9:16 keeps clear of feed UI (top and bottom bands); captions reserve a band above the bottom margin.
 */
import { createContext, useContext } from "react";
import type { Theme } from "./theme";

export type Orientation = "landscape" | "portrait" | "square";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  short: number;
  orientation: Orientation;
  /** Safe area (inside title-safe margins). */
  safe: Rect;
  /** Area scenes lay out in: safe area minus the caption band when captions are on. */
  content: Rect;
  /** Caption band (lower safe zone), or null. */
  captionBand: Rect | null;
  cx: number;
  cy: number;
}

export function buildLayout(width: number, height: number, theme: Theme, captions: boolean): Layout {
  const short = Math.min(width, height);
  const ratio = width / height;
  const orientation: Orientation = ratio > 1.2 ? "landscape" : ratio < 0.83 ? "portrait" : "square";
  let mx: number, top: number, bottom: number;
  if (orientation === "landscape") {
    mx = width * 0.075;
    top = height * 0.09;
    bottom = height * 0.09;
  } else if (orientation === "portrait") {
    mx = width * 0.075;
    top = height * 0.1;
    bottom = height * 0.13;
  } else {
    mx = width * 0.08;
    top = height * 0.08;
    bottom = height * 0.08;
  }
  const safe: Rect = { x: mx, y: top, w: width - 2 * mx, h: height - top - bottom };
  let content = safe;
  let captionBand: Rect | null = null;
  if (captions) {
    const b = theme.type.body;
    const bandH = Math.round(b.px * b.lineHeight * 2 + theme.sp(3));
    captionBand = { x: safe.x, y: safe.y + safe.h - bandH, w: safe.w, h: bandH };
    content = { ...safe, h: safe.h - bandH - theme.sp(3) };
  }
  return { width, height, short, orientation, safe, content, captionBand, cx: width / 2, cy: height / 2 };
}

export const LayoutContext = createContext<Layout | null>(null);

export function useLayout(): Layout {
  const l = useContext(LayoutContext);
  if (!l) throw new Error("useLayout outside LayoutContext");
  return l;
}

/** Fit a box of aspect w/h inside a rect, capped at maxW/maxH, centred. */
export function fitBox(area: Rect, aspect: number, maxW = Infinity, maxH = Infinity): Rect {
  let w = Math.min(area.w, maxW);
  let h = w / aspect;
  if (h > Math.min(area.h, maxH)) {
    h = Math.min(area.h, maxH);
    w = h * aspect;
  }
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
