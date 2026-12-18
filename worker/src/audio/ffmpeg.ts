/**
 * Locating and running ffmpeg. Order: $FFMPEG_PATH, `ffmpeg` on PATH, then the binary Remotion ships in
 * @remotion/compositor-<platform> (it has loudnorm, which is all the sound engine needs).
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SR, stereo, type Stereo } from "./synth.js";

export interface FfmpegBin {
  path: string;
  /** Extra environment (library path for the bundled binary). */
  env?: NodeJS.ProcessEnv;
}

let cached: FfmpegBin | null | undefined;

function works(bin: FfmpegBin): boolean {
  try {
    const r = spawnSync(bin.path, ["-hide_banner", "-version"], { env: bin.env, stdio: ["ignore", "pipe", "pipe"], timeout: 15000 });
    return r.status === 0;
  } catch {
    return false;
  }
}

function bundled(): FfmpegBin | null {
  const here = dirname(fileURLToPath(import.meta.url));
  // worker/src/audio -> worker/node_modules/@remotion
  for (const root of [resolve(here, "../../node_modules/@remotion"), resolve(process.cwd(), "node_modules/@remotion")]) {
    if (!existsSync(root)) continue;
    for (const d of readdirSync(root)) {
      if (!d.startsWith("compositor-")) continue;
      const dir = join(root, d);
      const exe = join(dir, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
      if (existsSync(exe)) {
        const env = { ...process.env };
        if (process.platform === "linux") env.LD_LIBRARY_PATH = [dir, env.LD_LIBRARY_PATH].filter(Boolean).join(":");
        if (process.platform === "darwin") env.DYLD_LIBRARY_PATH = [dir, env.DYLD_LIBRARY_PATH].filter(Boolean).join(":");
        return { path: exe, env };
      }
    }
  }
  return null;
}

/** The ffmpeg to use, or null when none is available. */
export function findFfmpeg(): FfmpegBin | null {
  if (cached !== undefined) return cached;
  const candidates: (FfmpegBin | null)[] = [process.env.FFMPEG_PATH ? { path: process.env.FFMPEG_PATH } : null, { path: "ffmpeg" }, bundled()];
  for (const c of candidates) {
    if (c && works(c)) {
      cached = c;
      return c;
    }
  }
  cached = null;
  return null;
}

export interface RunResult {
  code: number;
  stdout: Buffer;
  stderr: string;
}

export function runFfmpeg(args: string[], bin = findFfmpeg()): Promise<RunResult> {
  if (!bin) return Promise.reject(new Error("ffmpeg not found (set FFMPEG_PATH)"));
  return new Promise((res, rej) => {
    const p = spawn(bin.path, ["-hide_banner", "-nostdin", ...args], { env: bin.env, stdio: ["ignore", "pipe", "pipe"] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    p.stdout.on("data", (d: Buffer) => out.push(d));
    p.stderr.on("data", (d: Buffer) => err.push(d));
    p.on("error", rej);
    p.on("close", (code) => res({ code: code ?? 1, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString("utf8") }));
  });
}

/** Decode any audio file to stereo float at 48 kHz. */
export async function decodeAudio(path: string): Promise<Stereo> {
  // Local files only: a playlist (.m3u8) or concat file must not make ffmpeg fetch other URLs.
  const r = await runFfmpeg(["-v", "error", "-protocol_whitelist", "file", "-i", path, "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "2", "-ar", String(SR), "-"]);
  if (r.code !== 0) throw new Error(`ffmpeg could not decode ${path}: ${r.stderr.trim().slice(-400)}`);
  const n = Math.floor(r.stdout.length / 8);
  const f = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, n * 2);
  const st = stereo(n);
  for (let i = 0; i < n; i++) {
    st.L[i] = f[2 * i];
    st.R[i] = f[2 * i + 1];
  }
  return st;
}

export interface LoudnormStats {
  input_i: number;
  input_tp: number;
  input_lra: number;
  input_thresh: number;
  output_i: number;
  output_tp: number;
  target_offset: number;
  normalization_type: string;
}

function parseLoudnorm(stderr: string): LoudnormStats {
  const m = stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!m) throw new Error(`loudnorm produced no stats: ${stderr.slice(-400)}`);
  const j = JSON.parse(m[0]) as Record<string, string>;
  const num = (k: string): number => Number.parseFloat(j[k]);
  return {
    input_i: num("input_i"),
    input_tp: num("input_tp"),
    input_lra: num("input_lra"),
    input_thresh: num("input_thresh"),
    output_i: num("output_i"),
    output_tp: num("output_tp"),
    target_offset: num("target_offset"),
    normalization_type: j.normalization_type ?? "",
  };
}

/** loudnorm measurement pass (analysis only). */
export async function loudnormMeasure(path: string, targetI = -14, targetTp = -1, lra = 20): Promise<LoudnormStats> {
  const r = await runFfmpeg(["-i", path, "-af", `loudnorm=I=${targetI}:TP=${targetTp}:LRA=${lra}:print_format=json`, "-f", "null", "-"]);
  if (r.code !== 0) throw new Error(`loudnorm measure failed: ${r.stderr.slice(-400)}`);
  return parseLoudnorm(r.stderr);
}

/**
 * Two-pass loudnorm: measure, then apply with the measured values in linear mode (a pure gain when the
 * true-peak headroom allows, which the engine's own limiter guarantees). Writes 24-bit 48 kHz.
 */
export async function loudnormTwoPass(input: string, output: string, targetI = -14, targetTp = -1, lra = 20): Promise<{ first: LoudnormStats; second: LoudnormStats }> {
  const first = await loudnormMeasure(input, targetI, targetTp, lra);
  const af =
    `loudnorm=I=${targetI}:TP=${targetTp}:LRA=${lra}:measured_I=${first.input_i}:measured_TP=${first.input_tp}` +
    `:measured_LRA=${first.input_lra}:measured_thresh=${first.input_thresh}:offset=${first.target_offset}:linear=true:print_format=json`;
  const r = await runFfmpeg(["-y", "-i", input, "-af", af, "-ar", String(SR), "-c:a", "pcm_s24le", output]);
  if (r.code !== 0) throw new Error(`loudnorm apply failed: ${r.stderr.slice(-400)}`);
  return { first, second: parseLoudnorm(r.stderr) };
}

/** EBU R128 integrated loudness and true peak via the ebur128 filter (throws if the filter is unavailable). */
export async function ebur128(path: string): Promise<{ lufs: number; tp: number; lra: number }> {
  const r = await runFfmpeg(["-nostats", "-i", path, "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"]);
  if (r.code !== 0) throw new Error(`ebur128 failed: ${r.stderr.slice(-300)}`);
  const sum = r.stderr.slice(r.stderr.lastIndexOf("Summary:"));
  const i = sum.match(/I:\s+(-?[\d.]+|-inf) LUFS/);
  const tp = sum.match(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/);
  const lra = sum.match(/LRA:\s+(-?[\d.]+) LU/);
  if (!i || !tp) throw new Error("ebur128 summary not found");
  const num = (s: string) => (s === "-inf" ? -Infinity : Number.parseFloat(s));
  return { lufs: num(i[1]), tp: num(tp[1]), lra: lra ? num(lra[1]) : NaN };
}
