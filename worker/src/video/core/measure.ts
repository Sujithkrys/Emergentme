/**
 * Deterministic text measurement (no DOM): per-character advance estimates for the shipped
 * sans families. Used only for layout geometry (row heights, wrapping decisions, fit scales);
 * CSS wrapping + line clamps remain the hard safety net. Estimates err on the wide side.
 */

const LOWER: Record<string, number> = {
  a: 0.56, b: 0.6, c: 0.54, d: 0.6, e: 0.57, f: 0.37, g: 0.6, h: 0.59, i: 0.26, j: 0.27, k: 0.54, l: 0.26, m: 0.89,
  n: 0.59, o: 0.59, p: 0.6, q: 0.6, r: 0.38, s: 0.52, t: 0.37, u: 0.59, v: 0.54, w: 0.79, x: 0.53, y: 0.54, z: 0.52,
};
const UPPER_SPECIAL: Record<string, number> = { I: 0.29, J: 0.5, M: 0.86, W: 0.98, L: 0.56, F: 0.6, E: 0.62, T: 0.64 };
const OTHER: Record<string, number> = {
  " ": 0.27, ".": 0.27, ",": 0.27, ":": 0.27, ";": 0.27, "'": 0.22, '"': 0.38, "-": 0.42, "–": 0.55, "—": 0.9,
  "$": 0.62, "%": 0.84, "/": 0.4, "(": 0.35, ")": 0.35, "+": 0.62, "#": 0.66, "&": 0.7, "?": 0.5, "!": 0.3, "›": 0.36,
  "@": 0.95,
};

const FAMILY_FACTOR: Record<string, number> = {
  Inter: 1,
  "Inter Tight": 0.91,
  Geist: 0.98,
  "Geist Mono": 1.08,
  Figtree: 0.96,
  Sora: 1.12,
};

export interface MeasureStyle {
  px: number;
  family: string;
  weight: number;
  /** letter spacing in em */
  tracking?: number;
}

function charEm(ch: string): number {
  if (LOWER[ch] !== undefined) return LOWER[ch]!;
  if (/[A-Z]/.test(ch)) return UPPER_SPECIAL[ch] ?? 0.69;
  if (/[0-9]/.test(ch)) return 0.62;
  if (OTHER[ch] !== undefined) return OTHER[ch]!;
  return 0.62;
}

/** Estimated rendered width in px (with a small safety margin). */
export function measureText(text: string, style: MeasureStyle): number {
  const fam = FAMILY_FACTOR[style.family] ?? 1;
  const wf = 1 + ((style.weight - 500) / 100) * 0.022;
  let em = 0;
  for (const ch of Array.from(text)) em += charEm(ch) + (style.tracking ?? 0);
  return em * style.px * fam * wf * 1.03;
}

/** Greedy word wrap into lines no wider than maxWidth. Long single words get their own line. */
export function wrapText(text: string, maxWidth: number, style: MeasureStyle): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || measureText(next, style) <= maxWidth) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

export function lineCount(text: string, maxWidth: number, style: MeasureStyle): number {
  return wrapText(text, maxWidth, style).length;
}

/** Scale factor (<= 1) so the widest word fits maxWidth: a guard for single very long words. */
export function longestWordFit(text: string, maxWidth: number, style: MeasureStyle): number {
  const widest = Math.max(0, ...text.split(/\s+/).map((w) => measureText(w, style)));
  // 6% headroom: the width table is an estimate, and a clipped word is worse than a small one.
  const room = maxWidth * 0.94;
  return widest > room ? room / widest : 1;
}

/**
 * Narrowest width (<= maxWidth) at which `text` still wraps into the same number of lines as at
 * maxWidth: set as a box's max-width it gives evenly balanced rows (no one-word orphan, no tall
 * stack). Never narrower than the widest word. Returns maxWidth when the text fits on one line.
 */
export function balancedWidth(text: string, maxWidth: number, style: MeasureStyle): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return maxWidth;
  const k = lineCount(text, maxWidth, style);
  if (k <= 1) return maxWidth;
  let lo = Math.max(...words.map((w) => measureText(w, style)));
  let hi = maxWidth;
  if (lo >= hi) return maxWidth;
  for (let i = 0; i < 24 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    if (lineCount(text, mid, style) <= k) hi = mid;
    else lo = mid;
  }
  return Math.min(maxWidth, Math.ceil(hi) + 1);
}
