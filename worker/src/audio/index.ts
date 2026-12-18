/**
 * Sound engine entry point.
 *
 *   composeSoundtrack(spec, timeline, { outDir, voPath? })
 *     -> { wavPath, srtPath, loudnessLUFS, truePeakDb, ... }
 *
 * Music and effects are synthesised from the spec and timeline (no samples), mixed with the optional
 * voiceover, mastered to -14 LUFS / -1 dBTP, written as 24-bit 48 kHz WAV, and confirmed with a two-pass
 * ffmpeg loudnorm. The VO script is written next to it as an .srt.
 */
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Timeline, VideoSpec } from "@mintframe/spec";
import { decodeAudio, ebur128, findFfmpeg, loudnormMeasure, loudnormTwoPass, type LoudnormStats } from "./ffmpeg.js";
import { master, samplePeak, sumBuses, type BusLevels } from "./mix.js";
import { renderMusic, type MusicPlan } from "./music.js";
import { renderSfx, type Placement } from "./sfx.js";
import { buildSrt } from "./srt.js";
import { SR, dbToGain, type Stereo } from "./synth.js";
import { readWav, writeWav24 } from "./wav.js";

export { buildSrt } from "./srt.js";
export { renderMusic, planMusic, type MusicPlan } from "./music.js";
export { renderSfx, sfxVoice, type Placement } from "./sfx.js";
export { integratedLoudness, truePeakDb as measureTruePeakDb, master } from "./mix.js";

export const TARGET_LUFS = -14;
/** -1.5 dBTP on the WAV, so the AAC encode (which overshoots by ~0.3-0.5 dB) still lands at or below -1 dBTP. */
export const TARGET_TP = -1.5;

export interface Stems {
  music: Stereo;
  sfx: Stereo;
  plan: MusicPlan;
  placements: Placement[];
}

/** Pure synthesis (no files, no ffmpeg): the music and SFX buses for a spec. Deterministic. */
export function renderStems(spec: VideoSpec, timeline: Timeline): Stems {
  const { mix: music, plan } = renderMusic(spec, timeline);
  const def = plan.mood;
  const mode = def === "uplifting" ? "major" : "minor";
  const { bus: sfx, placements } = renderSfx(timeline, plan.seed, { tonic: plan.tonic, mode });
  return { music, sfx, plan, placements };
}

export interface SoundtrackOptions {
  outDir: string;
  /** Recorded or generated voiceover (any format ffmpeg reads), aligned to t = 0 of the film. */
  voPath?: string;
  /** Also write music.wav and sfx.wav stems (for checking sync). */
  stems?: boolean;
  /** File name of the master, default "soundtrack.wav". */
  fileName?: string;
  levels?: Partial<BusLevels>;
}

export interface SoundtrackResult {
  wavPath: string;
  srtPath: string;
  /** Integrated loudness of the written file (ffmpeg loudnorm measurement; internal meter if ffmpeg is missing). */
  loudnessLUFS: number;
  /** True peak of the written file in dBTP. */
  truePeakDb: number;
  durationSec: number;
  /** "linear" when loudnorm applied a pure gain, "dynamic" if it had to compress, "internal" without ffmpeg. */
  normalization: string;
  internal: { lufs: number; truePeakDb: number; glueGrDb: number; limiterGrDb: number };
  stems?: { music: string; sfx: string };
  timingsMs: Record<string, number>;
}

/**
 * Loudness and true peak of a written file: ffmpeg's ebur128 meter when this ffmpeg has it (fast), else a
 * loudnorm analysis pass; `fallback` (loudnorm's own output stats) is used only if both fail.
 */
async function measureFile(path: string, fallback: LoudnormStats | null): Promise<{ lufs: number; tp: number }> {
  try {
    return await ebur128(path);
  } catch {
    try {
      const m = await loudnormMeasure(path, TARGET_LUFS, TARGET_TP);
      return { lufs: m.input_i, tp: m.input_tp };
    } catch (e) {
      if (fallback) return { lufs: fallback.output_i, tp: fallback.output_tp };
      throw e;
    }
  }
}

export async function composeSoundtrack(spec: VideoSpec, timeline: Timeline, opts: SoundtrackOptions): Promise<SoundtrackResult> {
  const t0 = performance.now();
  const timings: Record<string, number> = {};
  const lap = (k: string, from: number) => (timings[k] = Math.round(performance.now() - from));
  const outDir = resolve(opts.outDir);
  mkdirSync(outDir, { recursive: true });

  let t = performance.now();
  const stems = renderStems(spec, timeline);
  lap("synth", t);

  let vo: Stereo | null = null;
  if (opts.voPath) {
    t = performance.now();
    vo = await decodeAudio(opts.voPath);
    lap("decodeVo", t);
  }

  t = performance.now();
  const sum = sumBuses({ music: stems.music, sfx: stems.sfx, vo, voSlots: timeline.voSlots, levels: opts.levels });
  const m = master(sum, { targetLufs: TARGET_LUFS, ceilingDb: -2 });
  lap("master", t);

  const wavPath = join(outDir, opts.fileName ?? "soundtrack.wav");
  const prePath = `${wavPath}.pre.wav`;
  writeWav24(prePath, m.out);

  let loudnessLUFS = m.lufs;
  let truePeak = m.truePeakDb;
  let normalization = "internal";
  if (findFfmpeg()) {
    t = performance.now();
    const tmpOut = `${wavPath}.ln.wav`;
    const { second } = await loudnormTwoPass(prePath, tmpOut, TARGET_LUFS, TARGET_TP);
    normalization = second.normalization_type || "unknown";
    rmSync(prePath, { force: true });
    renameSync(tmpOut, wavPath);
    const check = await measureFile(wavPath, second);
    loudnessLUFS = check.lufs;
    truePeak = check.tp;
    // loudnorm resamples internally; if that nudged the peak over the line, trim and rewrite (pure gain)
    if (truePeak > TARGET_TP) {
      const w = readWav(wavPath).data;
      const g = dbToGain(TARGET_TP - 0.1 - truePeak);
      for (const ch of [w.L, w.R]) for (let i = 0; i < ch.length; i++) ch[i] *= g;
      writeWav24(wavPath, w);
      const again = await measureFile(wavPath, null);
      loudnessLUFS = again.lufs;
      truePeak = again.tp;
    }
    lap("loudnorm", t);
  } else {
    renameSync(prePath, wavPath);
  }

  const srtPath = join(outDir, "vo-script.srt");
  writeFileSync(srtPath, buildSrt(timeline), "utf8");

  let stemPaths: SoundtrackResult["stems"];
  if (opts.stems) {
    // stems are peak-normalised to -1 dBFS independently: for inspection and sync checks, not for mixing
    const norm = (st: Stereo): Stereo => {
      const p = samplePeak(st);
      const g = p > 0 ? dbToGain(-1) / p : 1;
      return { L: st.L.map((v) => v * g), R: st.R.map((v) => v * g) };
    };
    stemPaths = { music: join(outDir, "music.wav"), sfx: join(outDir, "sfx.wav") };
    writeWav24(stemPaths.music, norm(stems.music));
    writeWav24(stemPaths.sfx, norm(stems.sfx));
  }
  lap("total", t0);

  return {
    wavPath,
    srtPath,
    loudnessLUFS,
    truePeakDb: truePeak,
    durationSec: stems.music.L.length / SR,
    normalization,
    internal: { lufs: m.lufs, truePeakDb: m.truePeakDb, glueGrDb: m.glueGrDb, limiterGrDb: m.limiterGrDb },
    stems: stemPaths,
    timingsMs: timings,
  };
}
