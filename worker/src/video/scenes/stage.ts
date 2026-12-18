/** Window placement for screen scenes: size the window to the area, scale down if it cannot fit. */
import type { Screen } from "@mintframe/spec";
import type { Layout, Rect } from "../core/layout";
import type { Theme } from "../core/theme";
import { layoutScreen, type ScreenGeo } from "../kit/screens/layout";

export interface Placement {
  /** Window top-left in scene coordinates (after scaling). */
  x: number;
  y: number;
  /** Unscaled window size (geometry space). */
  w: number;
  h: number;
  /** Uniform scale applied to the window (<= 1 when the natural height does not fit). */
  scale: number;
  geo: ScreenGeo;
}

const GROWS: Screen["kind"][] = ["dashboard", "analytics"];

export function placeWindow(th: Theme, layout: Layout, area: Rect, screen: Screen, opts: { widthFrac?: number } = {}): Placement {
  const land = layout.orientation === "landscape";
  const frac = opts.widthFrac ?? (land ? 0.8 : 1);
  let w = Math.min(area.w * frac, land ? 1480 * th.s : area.w);
  // Keep landscape windows from getting too wide for short areas.
  if (land) w = Math.min(w, area.h * 1.9);
  const natural = layoutScreen(screen, w, null, th).natural;
  let h = natural;
  if (GROWS.includes(screen.kind)) h = Math.max(natural, Math.min(area.h, w * (land ? 0.6 : layout.orientation === "portrait" ? 1.35 : 0.95)));
  else if (screen.kind === "chat") h = Math.max(natural, Math.min(area.h, natural * 1.06));
  const scale = h > area.h ? area.h / h : 1;
  const geo = layoutScreen(screen, w, h, th);
  const sw = w * scale;
  const sh = h * scale;
  return { x: area.x + (area.w - sw) / 2, y: area.y + (area.h - sh) / 2, w, h, scale, geo };
}

/** Convert a local window point to scene coordinates. */
export const toScene = (p: Placement, pt: { x: number; y: number }) => ({ x: p.x + pt.x * p.scale, y: p.y + pt.y * p.scale });
