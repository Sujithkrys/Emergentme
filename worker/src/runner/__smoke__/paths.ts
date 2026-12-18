/**
 * Smoke-test doubles for the runner (no React here; safe to import from Node).
 * - SMOKE_ENTRY: a tiny Remotion entry registering "MintVideo" that reads inputProps.spec.
 * - smokeSoundtrack: a stub with the composeSoundtrack signature. It synthesises a quiet tone plus
 *   a click on every timeline event and writes an .srt of the VO slots.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Timeline, VideoSpec } from "@mintframe/spec";
import type { SoundtrackResult } from "../render.js";

export const SMOKE_ENTRY = path.join(path.dirname(fileURLToPath(import.meta.url)), "index.ts");

const RATE = 48_000;

function srtTime(sec: number): string {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

export async function smokeSoundtrack(
  _spec: VideoSpec,
  timeline: Timeline,
  opts: { outDir: string; voPath?: string },
): Promise<SoundtrackResult> {
  await fs.mkdir(opts.outDir, { recursive: true });
  const seconds = timeline.totalFrames / timeline.fps;
  const n = Math.ceil(seconds * RATE);
  const data = Buffer.alloc(n * 4);
  const clicks = timeline.events.map((e) => Math.round((e.frame / timeline.fps) * RATE));
  let ci = 0;
  for (let i = 0; i < n; i++) {
    let v = 0.04 * Math.sin((2 * Math.PI * 220 * i) / RATE);
    while (ci < clicks.length && clicks[ci]! + 2400 < i) ci++;
    for (let k = ci; k < clicks.length && clicks[k]! <= i; k++) {
      const d = i - clicks[k]!;
      if (d < 2400) v += 0.25 * Math.exp(-d / 300) * Math.sin((2 * Math.PI * 1200 * d) / RATE);
    }
    const s = Math.max(-1, Math.min(1, v)) * 32767;
    data.writeInt16LE(s | 0, i * 4);
    data.writeInt16LE(s | 0, i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  const wavPath = path.join(opts.outDir, "soundtrack.wav");
  await fs.writeFile(wavPath, Buffer.concat([header, data]));

  const srt = timeline.voSlots
    .map((s, i) => `${i + 1}\n${srtTime(s.from / timeline.fps)} --> ${srtTime((s.from + s.durationInFrames) / timeline.fps)}\n${s.text}\n`)
    .join("\n");
  const srtPath = path.join(opts.outDir, "vo-script.srt");
  await fs.writeFile(srtPath, srt);
  return { wavPath, srtPath, loudnessLUFS: null, truePeakDb: null };
}
