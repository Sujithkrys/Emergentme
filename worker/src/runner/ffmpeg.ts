/**
 * ffmpeg / ffprobe helpers. Uses Remotion's bundled binaries (they ship with
 * @remotion/compositor-<platform> and include libx264, aac and mjpeg) unless FFMPEG_PATH is set.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { RenderInternals } from "@remotion/renderer";
import { decodeAudio } from "../audio/ffmpeg.js";
import { truePeakDb } from "../audio/mix.js";

export interface FfBinaries {
  ffmpeg: string;
  ffprobe: string;
}

let cached: FfBinaries | null = null;

export function resolveFfBinaries(ffmpegPath: string | null = null): FfBinaries {
  if (ffmpegPath) {
    const dir = path.dirname(ffmpegPath);
    const probeName = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
    const probe = path.join(dir, probeName);
    return { ffmpeg: ffmpegPath, ffprobe: fs.existsSync(probe) ? probe : "ffprobe" };
  }
  if (cached) return cached;
  try {
    const ffmpeg = RenderInternals.getExecutablePath({ type: "ffmpeg", indent: false, logLevel: "error", binariesDirectory: null });
    const ffprobe = RenderInternals.getExecutablePath({ type: "ffprobe", indent: false, logLevel: "error", binariesDirectory: null });
    if (fs.existsSync(ffmpeg) && fs.existsSync(ffprobe)) {
      cached = { ffmpeg, ffprobe };
      return cached;
    }
  } catch {
    // fall through to PATH
  }
  cached = { ffmpeg: "ffmpeg", ffprobe: "ffprobe" };
  return cached;
}

/** Run a binary; resolves with stdout, rejects with the stderr tail on a non-zero exit. */
export function runBinary(bin: string, args: string[], opts: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    if (path.isAbsolute(bin)) {
      // Remotion's bundled ffmpeg loads shared libraries from its own folder.
      const dir = path.dirname(bin);
      env.PATH = `${dir}${path.delimiter}${env.PATH ?? ""}`;
      if (process.platform === "linux") env.LD_LIBRARY_PATH = `${dir}${path.delimiter}${env.LD_LIBRARY_PATH ?? ""}`;
      if (process.platform === "darwin") env.DYLD_LIBRARY_PATH = `${dir}${path.delimiter}${env.DYLD_LIBRARY_PATH ?? ""}`;
    }
    // stdin must not be an open pipe: ffmpeg waits on it for interactive keys and never exits.
    const child = spawn(bin, args, {
      env,
      windowsHide: true,
      signal: opts.signal,
      stdio: ["ignore", "pipe", "pipe"],
      timeout: opts.timeoutMs ?? 10 * 60_000,
      killSignal: "SIGKILL",
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => {
      err += d;
      if (err.length > 64_000) err = err.slice(-32_000);
    });
    child.on("error", reject);
    child.on("close", (code, sig) => {
      if (code === 0) resolve(out);
      else
        reject(
          new Error(`${path.basename(bin)} exited with ${sig ? `signal ${sig}` : `code ${code}`}: ${err.trim().split("\n").slice(-6).join(" | ")}`),
        );
    });
  });
}

/**
 * Mux a silent video with a soundtrack: video stream copied, audio AAC 192k 48 kHz.
 * The video length is authoritative: `apad=whole_dur` pads a short soundtrack with silence and
 * `-t` trims a long one. (A bare `apad` + `-shortest` never ends when the video is stream-copied:
 * ffmpeg keeps pulling infinite padding.) `-shortest` stays as a second guard. `+faststart` moves
 * the moov atom up for progressive playback.
 */
export async function muxVideoAudio(
  bins: FfBinaries,
  input: { videoPath: string; audioPath: string; outPath: string; durationSec: number; gainDb?: number },
  opts: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<void> {
  await runBinary(
    bins.ffmpeg,
    [
      "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
      "-i", input.videoPath,
      "-i", input.audioPath,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "copy",
      "-af", `${input.gainDb ? `volume=${input.gainDb.toFixed(2)}dB,` : ""}apad=whole_dur=${input.durationSec.toFixed(3)}`,
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
      "-t", input.durationSec.toFixed(3),
      "-shortest",
      "-movflags", "+faststart",
      input.outPath,
    ],
    opts,
  );
}

/**
 * True peak (dBTP) of a file's audio, decoded to 48 kHz float and measured with the mastering
 * chain's own 4x-oversampled meter (Remotion's bundled ffmpeg has no ebur128 filter). The AAC
 * encode can overshoot the WAV master's peak by a dB or more, so the final file is checked after
 * the mux. Returns null when the file cannot be decoded.
 */
export async function measureTruePeak(file: string): Promise<number | null> {
  try {
    const st = await decodeAudio(file);
    return st.L.length ? truePeakDb(st) : null;
  } catch {
    return null;
  }
}

/**
 * Mux, then keep the final AAC under a true-peak ceiling. The AAC encode can push the master's
 * true peak (-1.5 dBTP) over -1 dBTP; if it did, re-encode with a gain cut: half the overshoot
 * first (the encoder's overshoot is not linear in the gain, and a full cut can land a whole LU
 * under the loudness target), then the full overshoot, then 1.5x. Returns the final true peak
 * (null if it could not be measured).
 */
export async function muxWithPeakCeiling(
  bins: FfBinaries,
  input: { videoPath: string; audioPath: string; outPath: string; durationSec: number },
  ceilingDb: number,
  opts: { signal?: AbortSignal; timeoutMs?: number; onRetry?: (info: { before: number; gainDb: number; after: number | null }) => void } = {},
): Promise<number | null> {
  const run = { signal: opts.signal, timeoutMs: opts.timeoutMs };
  await muxVideoAudio(bins, input, run);
  const first = await measureTruePeak(input.outPath);
  if (first === null || first <= ceilingDb) return first;
  const over = first - ceilingDb + 0.1;
  let tp: number | null = first;
  for (const k of [0.5, 1, 1.5]) {
    const gainDb = -over * k;
    await muxVideoAudio(bins, { ...input, gainDb }, run);
    tp = await measureTruePeak(input.outPath);
    opts.onRetry?.({ before: first, gainDb: Number(gainDb.toFixed(2)), after: tp });
    if (tp === null || tp <= ceilingDb) break;
  }
  return tp;
}

export interface ProbeResult {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  fps: number | null;
}

export async function probeMedia(bins: FfBinaries, file: string): Promise<ProbeResult> {
  const out = await runBinary(bins.ffprobe, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], { timeoutMs: 60_000 });
  const j = JSON.parse(out) as {
    format?: { duration?: string };
    streams?: { codec_type?: string; codec_name?: string; width?: number; height?: number; r_frame_rate?: string; duration?: string }[];
  };
  const v = j.streams?.find((s) => s.codec_type === "video");
  const a = j.streams?.find((s) => s.codec_type === "audio");
  let fps: number | null = null;
  if (v?.r_frame_rate) {
    const [n, d] = v.r_frame_rate.split("/").map(Number);
    if (n && d) fps = n / d;
  }
  return {
    durationSec: Number(j.format?.duration ?? v?.duration ?? 0),
    width: v?.width ?? 0,
    height: v?.height ?? 0,
    hasAudio: !!a,
    videoCodec: v?.codec_name ?? null,
    audioCodec: a?.codec_name ?? null,
    fps,
  };
}
