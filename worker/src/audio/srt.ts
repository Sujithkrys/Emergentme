/** SubRip (.srt) of the voiceover script, timed from timeline.voSlots, so a voice can be recorded to the cut. */
import type { Timeline } from "@mintframe/spec";

/** Milliseconds to "HH:MM:SS,mmm". */
export function srtTime(ms: number): string {
  const t = Math.max(0, Math.round(ms));
  const h = Math.floor(t / 3600000);
  const m = Math.floor((t % 3600000) / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const r = t % 1000;
  const p = (v: number, w = 2) => String(v).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

/** Greedy wrap to lines of at most `max` characters (a single long word stays whole). */
export function wrapLine(text: string, max = 42): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  // balance two lines when the second is very short
  if (lines.length === 2 && lines[1].length < lines[0].length / 3) {
    const all = words;
    let best = lines;
    let bestDiff = Infinity;
    for (let k = 1; k < all.length; k++) {
      const a = all.slice(0, k).join(" ");
      const b = all.slice(k).join(" ");
      if (a.length > max || b.length > max) continue;
      const d = Math.abs(a.length - b.length);
      if (d < bestDiff) {
        bestDiff = d;
        best = [a, b];
      }
    }
    return best;
  }
  return lines;
}

export function buildSrt(timeline: Timeline): string {
  const fps = timeline.fps;
  const cues = timeline.voSlots
    .filter((s) => s.text.trim().length > 0)
    .map((s, i) => {
      const start = (s.from / fps) * 1000;
      const end = ((s.from + s.durationInFrames) / fps) * 1000;
      return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${wrapLine(s.text).join("\n")}\n`;
    });
  return cues.join("\n");
}
