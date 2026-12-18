/**
 * Rendering: Remotion bundle (built once, serveUrl cached), one shared headless Chrome, stills,
 * silent H.264, soundtrack, mux and poster. No DB or storage here, so local.ts and the job runner
 * share it.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bundle } from "@remotion/bundler";
import {
  ensureBrowser,
  makeCancelSignal,
  openBrowser,
  renderMedia,
  renderStill,
  selectComposition,
  type ChromiumOptions,
  type HeadlessBrowser,
  type OpenGlRenderer,
} from "@remotion/renderer";
import { buildTimeline, validateSpec, type Timeline, type TimelineScene, type VideoSpec } from "@mintframe/spec";
import { WORKER_ROOT } from "./env.js";
import { muxWithPeakCeiling, probeMedia, resolveFfBinaries, type FfBinaries, type ProbeResult } from "./ffmpeg.js";
import { errorMessage, type Logger } from "./log.js";

export const COMPOSITION_ID = "MintVideo";
export const DEFAULT_ENTRY = path.join(WORKER_ROOT, "src", "video", "index.ts");
export const DEFAULT_AUDIO_MODULE = path.join(WORKER_ROOT, "src", "audio", "index.ts");
export const PUBLIC_DIR = path.join(WORKER_ROOT, "public");

export type RenderQuality = "preview" | "final";

/** Contract of worker/src/audio (composeSoundtrack). Extra fields are tolerated. */
export interface SoundtrackResult {
  wavPath: string;
  srtPath?: string | null;
  loudnessLUFS?: number | null;
  truePeakDb?: number | null;
}
export type ComposeSoundtrack = (
  spec: VideoSpec,
  timeline: Timeline,
  opts: { outDir: string; voPath?: string },
) => Promise<SoundtrackResult>;

/** Raised for failures a retry cannot fix (invalid spec, missing module). */
export class PermanentError extends Error {
  readonly permanent = true;
}
export function isPermanent(e: unknown): boolean {
  return !!(e && typeof e === "object" && (e as { permanent?: boolean }).permanent);
}

/** normalise + validate; throws PermanentError listing the lint/schema errors. */
export function prepareSpec(raw: unknown): { spec: VideoSpec; timeline: Timeline; warnings: string[] } {
  const res = validateSpec(raw);
  if (!res.ok) {
    throw new PermanentError(`spec is invalid: ${res.errors.slice(0, 12).join("; ")}${res.errors.length > 12 ? ` (+${res.errors.length - 12} more)` : ""}`);
  }
  const spec = res.spec as VideoSpec;
  return { spec, timeline: buildTimeline(spec), warnings: res.warnings };
}

/** Load composeSoundtrack from a module path at runtime (the audio module is optional at typecheck time). */
export async function loadComposeSoundtrack(modulePath = DEFAULT_AUDIO_MODULE): Promise<ComposeSoundtrack> {
  try {
    await fs.access(modulePath);
  } catch {
    throw new PermanentError(`sound engine not found at ${modulePath}`);
  }
  const mod = (await import(pathToFileURL(modulePath).href)) as { composeSoundtrack?: unknown };
  if (typeof mod.composeSoundtrack !== "function") {
    throw new PermanentError(`${modulePath} does not export composeSoundtrack()`);
  }
  return mod.composeSoundtrack as ComposeSoundtrack;
}

/** Absolute frame for the poster: hero of logo-reveal, else logo-outro, else the last scene. */
export function posterScene(timeline: Timeline): TimelineScene {
  return (
    timeline.scenes.find((s) => s.type === "logo-reveal") ??
    timeline.scenes.find((s) => s.type === "logo-outro") ??
    timeline.scenes[timeline.scenes.length - 1]!
  );
}

export function stillFrame(scene: TimelineScene, totalFrames: number): number {
  return Math.max(0, Math.min(totalFrames - 1, scene.from + scene.heroFrame));
}

export interface RendererOptions {
  entryPoint?: string;
  publicDir?: string;
  compositionId?: string;
  gl: OpenGlRenderer;
  concurrency: number;
  ffmpegPath?: string | null;
  composeSoundtrack: ComposeSoundtrack | (() => Promise<ComposeSoundtrack>);
  log: Logger;
  /** Max time for one frame (delayRender, font loading). */
  timeoutMs?: number;
}

export interface StillsOutput {
  spec: VideoSpec;
  timeline: Timeline;
  frames: { sceneId: string; frame: number; path: string }[];
}

export interface VideoOutput {
  spec: VideoSpec;
  timeline: Timeline;
  silentPath: string;
  wavPath: string;
  srtPath: string | null;
  videoPath: string;
  posterPath: string;
  probe: ProbeResult;
  loudnessLUFS: number | null;
  truePeakDb: number | null;
  /** True peak of the final AAC audio (null if it could not be measured). */
  encodedTruePeakDb: number | null;
  timings: Record<string, number>;
}

/** Ceiling for the true peak of the final AAC audio (dBTP). */
const ENCODED_TP_CEILING = -1;

/** Fraction of a render job spent in each phase (progress reporting). */
export const RENDER_PHASES = { frames: 0.82, soundtrack: 0.08, mux: 0.03, poster: 0.02 } as const;

export class Renderer {
  readonly entryPoint: string;
  readonly compositionId: string;
  private serveUrl: string | null = null;
  private bundling: Promise<string> | null = null;
  private browser: HeadlessBrowser | null = null;
  private ff: FfBinaries;
  private soundtrackFn: ComposeSoundtrack | null = null;
  private log: Logger;
  /** Remotion's own log level (REMOTION_LOG_LEVEL=verbose to debug renders). */
  private rlog: "error" | "warn" | "info" | "verbose" =
    (["error", "warn", "info", "verbose"] as const).find((l) => l === process.env.REMOTION_LOG_LEVEL) ?? "error";

  constructor(private opts: RendererOptions) {
    this.entryPoint = path.resolve(opts.entryPoint ?? DEFAULT_ENTRY);
    this.compositionId = opts.compositionId ?? COMPOSITION_ID;
    this.ff = resolveFfBinaries(opts.ffmpegPath ?? null);
    this.log = opts.log.child({ component: "render" });
  }

  get chromiumOptions(): ChromiumOptions {
    return { gl: this.opts.gl };
  }

  get ffBinaries(): FfBinaries {
    return this.ff;
  }

  /** Bundle once (memoised) and start the browser. Safe to call repeatedly. */
  async init(): Promise<void> {
    await this.getServeUrl();
    await this.getBrowser();
  }

  async getServeUrl(): Promise<string> {
    if (this.serveUrl) return this.serveUrl;
    if (!this.bundling) {
      this.bundling = (async () => {
        try {
          await fs.access(this.entryPoint);
        } catch {
          throw new PermanentError(`Remotion entry not found: ${this.entryPoint}`);
        }
        const t0 = Date.now();
        let lastPct = -1;
        const url = await bundle({
          entryPoint: this.entryPoint,
          publicDir: this.opts.publicDir ?? PUBLIC_DIR,
          rootDir: WORKER_ROOT,
          enableCaching: true,
          onProgress: (p) => {
            const pct = Math.floor(p / 25) * 25;
            if (pct !== lastPct) {
              lastPct = pct;
              this.log.debug("bundling", { pct: p });
            }
          },
        });
        this.log.info("bundle ready", { entry: this.entryPoint, ms: Date.now() - t0 });
        return url;
      })();
      this.bundling.catch(() => (this.bundling = null));
    }
    this.serveUrl = await this.bundling;
    return this.serveUrl;
  }

  async getBrowser(): Promise<HeadlessBrowser> {
    if (this.browser) return this.browser;
    await ensureBrowser({ logLevel: this.rlog });
    this.browser = await openBrowser("chrome", { chromiumOptions: this.chromiumOptions, logLevel: this.rlog });
    this.log.info("browser ready", { gl: this.opts.gl });
    return this.browser;
  }

  /** Close the browser so the next job starts a fresh one (after a crash or failed job). */
  async resetBrowser(): Promise<void> {
    const b = this.browser;
    this.browser = null;
    if (b) await b.close({ silent: true }).catch(() => {});
  }

  async close(): Promise<void> {
    await this.resetBrowser();
    // bundle() writes ~30 MB into a fresh temp dir on every start and never removes it.
    const url = this.serveUrl;
    this.serveUrl = null;
    this.bundling = null;
    if (url && path.isAbsolute(url) && path.basename(url).startsWith("remotion-webpack-bundle-")) {
      await fs.rm(url, { recursive: true, force: true }).catch(() => {});
    }
  }

  private async soundtrack(): Promise<ComposeSoundtrack> {
    if (this.soundtrackFn) return this.soundtrackFn;
    const s = this.opts.composeSoundtrack;
    // A zero-arg function is a loader; composeSoundtrack itself takes 3 arguments.
    this.soundtrackFn = s.length === 0 ? await (s as () => Promise<ComposeSoundtrack>)() : (s as ComposeSoundtrack);
    return this.soundtrackFn;
  }

  private async composition(spec: VideoSpec, timeline: Timeline) {
    const comp = await selectComposition({
      serveUrl: await this.getServeUrl(),
      id: this.compositionId,
      inputProps: { spec },
      puppeteerInstance: await this.getBrowser(),
      chromiumOptions: this.chromiumOptions,
      timeoutInMilliseconds: this.opts.timeoutMs ?? 60_000,
      logLevel: this.rlog,
    });
    if (comp.durationInFrames !== timeline.totalFrames || comp.width !== timeline.width || comp.height !== timeline.height) {
      this.log.warn("composition metadata differs from timeline", {
        composition: { durationInFrames: comp.durationInFrames, width: comp.width, height: comp.height },
        timeline: { totalFrames: timeline.totalFrames, width: timeline.width, height: timeline.height },
      });
    }
    return comp;
  }

  /** One PNG per scene at its hero frame (timeline.scenes[i].from + heroFrame). */
  async renderStills(
    rawSpec: unknown,
    outDir: string,
    opts: { onProgress?: (p: number) => void; signal?: AbortSignal; scale?: number } = {},
  ): Promise<StillsOutput> {
    const { spec, timeline } = prepareSpec(rawSpec);
    await fs.mkdir(outDir, { recursive: true });
    const comp = await this.composition(spec, timeline);
    const browser = await this.getBrowser();
    const serveUrl = await this.getServeUrl();
    const cancel = linkCancel(opts.signal);
    const scenes = timeline.scenes;
    const frames: StillsOutput["frames"] = new Array(scenes.length);
    let done = 0;
    const width = Math.min(4, Math.max(1, this.opts.concurrency));
    let next = 0;
    const worker = async () => {
      while (next < scenes.length) {
        const i = next++;
        const scene = scenes[i]!;
        const frame = stillFrame(scene, timeline.totalFrames);
        const file = path.join(outDir, `${scene.id}.png`);
        await renderStill({
          serveUrl,
          composition: comp,
          inputProps: { spec },
          frame,
          output: file,
          imageFormat: "png",
          scale: opts.scale ?? 1,
          overwrite: true,
          puppeteerInstance: browser,
          chromiumOptions: this.chromiumOptions,
          timeoutInMilliseconds: this.opts.timeoutMs ?? 60_000,
          cancelSignal: cancel.signal,
          logLevel: this.rlog,
        });
        frames[i] = { sceneId: scene.id, frame, path: file };
        done++;
        opts.onProgress?.(done / scenes.length);
      }
    };
    try {
      await Promise.all(Array.from({ length: width }, worker));
    } finally {
      cancel.dispose();
    }
    return { spec, timeline, frames };
  }

  /** Silent mp4 -> soundtrack -> mux -> poster. Files land in outDir. */
  async renderVideo(
    rawSpec: unknown,
    outDir: string,
    opts: { quality: RenderQuality; onProgress?: (p: number) => void; signal?: AbortSignal; voPath?: string },
  ): Promise<VideoOutput> {
    const { spec, timeline } = prepareSpec(rawSpec);
    await fs.mkdir(outDir, { recursive: true });
    const timings: Record<string, number> = {};
    const report = (p: number) => opts.onProgress?.(Math.max(0, Math.min(1, p)));
    const final = opts.quality === "final";
    const scale = final ? 1 : 0.5;
    const cancel = linkCancel(opts.signal);
    try {
      let t = Date.now();
      const comp = await this.composition(spec, timeline);
      const silentPath = path.join(outDir, "silent.mp4");
      await renderMedia({
        serveUrl: await this.getServeUrl(),
        composition: comp,
        inputProps: { spec },
        codec: "h264",
        crf: final ? 18 : 23,
        scale,
        imageFormat: "jpeg",
        jpegQuality: final ? 95 : 80,
        pixelFormat: "yuv420p",
        colorSpace: "bt709",
        muted: true,
        enforceAudioTrack: false,
        outputLocation: silentPath,
        overwrite: true,
        concurrency: this.opts.concurrency,
        puppeteerInstance: await this.getBrowser(),
        chromiumOptions: this.chromiumOptions,
        timeoutInMilliseconds: this.opts.timeoutMs ?? 60_000,
        cancelSignal: cancel.signal,
        logLevel: this.rlog,
        onProgress: ({ progress }) => report(progress * RENDER_PHASES.frames),
      });
      timings.framesMs = Date.now() - t;
      report(RENDER_PHASES.frames);
      opts.signal?.throwIfAborted();

      t = Date.now();
      const compose = await this.soundtrack();
      const audioDir = path.join(outDir, "audio");
      await fs.mkdir(audioDir, { recursive: true });
      const st = await compose(spec, timeline, { outDir: audioDir, ...(opts.voPath ? { voPath: opts.voPath } : {}) });
      await fs.access(st.wavPath).catch(() => {
        throw new Error(`composeSoundtrack returned a wavPath that does not exist: ${st.wavPath}`);
      });
      timings.soundtrackMs = Date.now() - t;
      report(RENDER_PHASES.frames + RENDER_PHASES.soundtrack);
      opts.signal?.throwIfAborted();

      t = Date.now();
      const videoPath = path.join(outDir, final ? "video.mp4" : "video-preview.mp4");
      const expected = timeline.totalFrames / timeline.fps;
      const encodedTp = await muxWithPeakCeiling(
        this.ff,
        { videoPath: silentPath, audioPath: st.wavPath, outPath: videoPath, durationSec: expected },
        ENCODED_TP_CEILING,
        { signal: opts.signal, timeoutMs: 5 * 60_000, onRetry: (info) => this.log.info("encoded true peak over ceiling; re-encoded audio", info) },
      );
      const probe = await probeMedia(this.ff, videoPath);
      if (!probe.hasAudio || Math.abs(probe.durationSec - expected) > 0.25) {
        throw new Error(`muxed file looks wrong: duration ${probe.durationSec.toFixed(2)}s (expected ${expected.toFixed(2)}s), audio=${probe.hasAudio}`);
      }
      timings.muxMs = Date.now() - t;
      report(RENDER_PHASES.frames + RENDER_PHASES.soundtrack + RENDER_PHASES.mux);

      t = Date.now();
      const posterPath = path.join(outDir, "poster.jpg");
      await renderStill({
        serveUrl: await this.getServeUrl(),
        composition: comp,
        inputProps: { spec },
        frame: stillFrame(posterScene(timeline), timeline.totalFrames),
        output: posterPath,
        imageFormat: "jpeg",
        jpegQuality: 88,
        scale,
        overwrite: true,
        puppeteerInstance: await this.getBrowser(),
        chromiumOptions: this.chromiumOptions,
        timeoutInMilliseconds: this.opts.timeoutMs ?? 60_000,
        cancelSignal: cancel.signal,
        logLevel: this.rlog,
      });
      timings.posterMs = Date.now() - t;
      report(RENDER_PHASES.frames + RENDER_PHASES.soundtrack + RENDER_PHASES.mux + RENDER_PHASES.poster);

      let srtPath: string | null = st.srtPath ?? null;
      if (srtPath) {
        try {
          await fs.access(srtPath);
        } catch {
          this.log.warn("soundtrack srtPath missing; skipping", { srtPath });
          srtPath = null;
        }
      }
      return {
        spec,
        timeline,
        silentPath,
        wavPath: st.wavPath,
        srtPath,
        videoPath,
        posterPath,
        probe,
        loudnessLUFS: st.loudnessLUFS ?? null,
        truePeakDb: st.truePeakDb ?? null,
        encodedTruePeakDb: encodedTp,
        timings,
      };
    } catch (e) {
      if (opts.signal?.aborted) throw new Error(`render cancelled: ${errorMessage(opts.signal.reason ?? e)}`);
      throw e;
    } finally {
      cancel.dispose();
    }
  }
}

/** Bridge an AbortSignal to Remotion's CancelSignal. */
function linkCancel(signal?: AbortSignal) {
  const { cancelSignal, cancel } = makeCancelSignal();
  const onAbort = () => cancel();
  if (signal) {
    if (signal.aborted) cancel();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return { signal: cancelSignal, dispose: () => signal?.removeEventListener("abort", onAbort) };
}

/** Fresh per-job working directory under base. */
export async function makeWorkDir(base: string, name: string): Promise<string> {
  const dir = path.join(base || os.tmpdir(), name);
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  return dir;
}
