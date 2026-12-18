/**
 * OFL fonts shipped in worker/public/fonts (with their licence files).
 * Only families allowed by docs/ARCHITECTURE.md: Inter, Inter Tight, Geist, Geist Mono, Figtree, Sora.
 */
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import type { FontFamily } from "@mintframe/spec";

type FontFile = [family: string, weight: number, file: string];

const range = (ws: number[], family: string, pattern: (w: number) => string): FontFile[] =>
  ws.map((w) => [family, w, pattern(w)]);

export const FONT_FILES: FontFile[] = [
  ...range([400, 500, 600], "Inter", (w) => `inter-latin-${w}-normal.woff2`),
  ...range([300, 400, 500, 600, 700, 800], "Inter Tight", (w) => `inter-tight-latin-${w}-normal.woff2`),
  ...range([400, 500, 600, 700], "Geist", (w) => `geist-sans-latin-${w}-normal.woff2`),
  ...range([400, 500], "Geist Mono", (w) => `geist-mono-latin-${w}-normal.woff2`),
  ...range([300, 400, 500, 600, 700, 800], "Figtree", (w) => `figtree-latin-${w}-normal.woff2`),
  ...range([600, 700], "Sora", (w) => `sora-latin-${w}-normal.woff2`),
];

/** Weights actually shipped for each family. */
export const FONT_WEIGHTS: Record<string, number[]> = FONT_FILES.reduce<Record<string, number[]>>((acc, [f, w]) => {
  (acc[f] ??= []).push(w);
  return acc;
}, {});

/** Nearest shipped weight (avoids faux-bold synthesis). */
export function snapWeight(family: string, weight: number): number {
  const ws = FONT_WEIGHTS[family];
  if (!ws?.length) return weight;
  return ws.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), ws[0]!);
}

/** CSS font-family stack for a spec font. */
export function fontStack(family: FontFamily | "Geist Mono"): string {
  return `"${family}", "Inter", system-ui, sans-serif`;
}

let fontsLoaded = false;
/** Registers every shipped font face once. @remotion/fonts delays rendering until they load. */
export const loadFonts = () => {
  if (fontsLoaded) return;
  fontsLoaded = true;
  for (const [family, weight, file] of FONT_FILES) {
    loadFont({ family, weight: String(weight), url: staticFile(`fonts/${file}`) }).catch((err) => {
      console.error(`font ${family} ${weight} failed`, err);
    });
  }
};
