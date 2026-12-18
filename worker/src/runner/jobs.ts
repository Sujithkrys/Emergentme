/**
 * One job, start to finish: load the spec version, render, upload, complete or fail.
 * Results follow docs/ARCHITECTURE.md ("Job runner"):
 *   stills -> { frames: [{ sceneId, url, frame }] }
 *   render -> { url, posterUrl, srtUrl, durationSec, width, height }
 */
import fs from "node:fs/promises";
import path from "node:path";
import type { VideoSpec } from "@mintframe/spec";
import type { JobRow, JobsDb } from "./db.js";
import { errorMessage, type Logger } from "./log.js";
import { isPermanent, makeWorkDir, PermanentError, type Renderer, type RenderQuality } from "./render.js";
import { mediaPaths, type MediaStore } from "./storage.js";

export interface StillsResult {
  frames: { sceneId: string; url: string; frame: number }[];
}
export interface RenderResult {
  url: string;
  posterUrl: string;
  srtUrl: string | null;
  durationSec: number;
  width: number;
  height: number;
}

export interface JobDeps {
  db: JobsDb;
  store: MediaStore;
  renderer: Renderer;
  workDir: string;
  log: Logger;
  /** Keep job working files after success (debugging). */
  keepFiles?: boolean;
  signal?: AbortSignal;
  /** Heartbeat interval for long steps without progress callbacks. */
  heartbeatMs?: number;
  /**
   * URL prefix that uploaded media (voiceover, logo) must start with, normally
   * `${SUPABASE_URL}/storage/v1/object/`. Anything else is refused (no fetching internal hosts).
   * Unset = no remote media allowed at all.
   */
  mediaUrlPrefix?: string | null;
  /** Max bytes for a downloaded voiceover. */
  maxVoiceoverBytes?: number;
}

export type JobOutcome =
  | { status: "done"; result: StillsResult | RenderResult }
  | { status: "queued" | "error" | "lost"; error: string };

export function parseQuality(params: Record<string, unknown> | null | undefined): RenderQuality {
  const q = params?.quality;
  if (q === undefined || q === null) return "final";
  if (q === "final" || q === "preview") return q;
  throw new PermanentError(`params.quality must be "preview" or "final" (got ${JSON.stringify(q)})`);
}

const VO_EXTENSIONS = new Set([".wav", ".mp3", ".m4a"]);
export const MAX_VOICEOVER_BYTES = 50 * 1024 * 1024;

/**
 * Remote media referenced by a spec (voiceover.audioUrl, brand.logoAssetUrl) must live in the
 * project's own storage: the director writes the spec from free-form user text, so an arbitrary
 * URL would let a prompt make the worker (or headless Chrome) fetch internal addresses.
 */
export function assertMediaUrls(spec: VideoSpec, prefix: string | null | undefined): void {
  const check = (label: string, url: string | null | undefined) => {
    if (!url) return;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new PermanentError(`${label} is not a valid URL`);
    }
    if (!prefix || !parsed.href.startsWith(prefix) || parsed.href.includes("/../") || parsed.search) {
      throw new PermanentError(`${label} must be a file in this project's storage (${prefix ?? "none configured"}), got ${parsed.origin}`);
    }
  };
  check("voiceover.audioUrl", spec.voiceover?.audioUrl);
  check("brand.logoAssetUrl", spec.brand?.logoAssetUrl);
}

/** Download an uploaded voiceover (voiceover.mode "upload") next to the job files, with a byte cap. */
async function fetchVoiceover(spec: VideoSpec, dir: string, log: Logger, maxBytes: number, signal?: AbortSignal): Promise<string | undefined> {
  const vo = spec.voiceover;
  if (vo.mode !== "upload" || !vo.audioUrl) return undefined;
  const ext = path.extname(new URL(vo.audioUrl).pathname).toLowerCase();
  if (!VO_EXTENSIONS.has(ext)) throw new PermanentError(`voiceover must be a .wav, .mp3 or .m4a file (got "${ext || "none"}")`);
  const res = await fetch(vo.audioUrl, { redirect: "error", signal });
  if (!res.ok || !res.body) throw new Error(`voiceover download failed: HTTP ${res.status}`);
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new PermanentError(`voiceover is too large (${declared} bytes, max ${maxBytes})`);
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength;
    if (total > maxBytes) throw new PermanentError(`voiceover is too large (over ${maxBytes} bytes)`);
    chunks.push(Buffer.from(chunk));
  }
  const file = path.join(dir, `voiceover${ext}`);
  await fs.writeFile(file, Buffer.concat(chunks));
  log.info("voiceover downloaded", { bytes: total });
  return file;
}

/** Errors that mean the shared headless browser died (crash, killed process), not that the job is bad. */
const BROWSER_GONE = /Target closed|Session closed|browser has disconnected|Connection closed|WebSocket is not open|socket hang up/i;
export function isBrowserGone(e: unknown): boolean {
  return BROWSER_GONE.test(errorMessage(e));
}
/** Jobs already handed back once because the browser died; a second time counts as a normal failure. */
const browserRequeued = new Set<string>();

export async function processJob(job: JobRow, deps: JobDeps): Promise<JobOutcome> {
  const { db, store, renderer } = deps;
  const log = deps.log.child({ jobId: job.id, kind: job.kind, projectId: job.project_id, attempt: job.attempts });
  const t0 = Date.now();
  const dir = await makeWorkDir(deps.workDir, job.id);
  // Per-job abort: worker shutdown (deps.signal) or the job was cancelled / taken away from us
  // (the backend gave up on it, or stale recovery requeued it), detected by a failed heartbeat.
  const jobAbort = new AbortController();
  let cancelled = false;
  const onShutdown = () => jobAbort.abort(deps.signal?.reason);
  if (deps.signal?.aborted) onShutdown();
  else deps.signal?.addEventListener("abort", onShutdown, { once: true });
  const lostLock = () => {
    if (cancelled || jobAbort.signal.aborted) return;
    cancelled = true;
    log.warn("job is no longer ours (cancelled or recovered elsewhere); stopping it");
    jobAbort.abort(new Error("job cancelled"));
  };
  const progress = (p: number) => {
    db.updateProgress(job.id, p).catch((e) => log.warn("progress write failed", { err: e }));
  };
  const hb = setInterval(() => {
    db.heartbeat(job.id)
      .then((ok) => {
        if (!ok) lostLock();
      })
      .catch((e) => log.warn("heartbeat failed", { err: e }));
  }, deps.heartbeatMs ?? 15_000);
  log.info("job started");
  try {
    const sv = await db.loadSpecVersion(job.spec_version_id);
    if (sv.project_id !== job.project_id) {
      throw new PermanentError(`spec_version ${job.spec_version_id} belongs to project ${sv.project_id}, not ${job.project_id}`);
    }
    assertMediaUrls(sv.spec as VideoSpec, deps.mediaUrlPrefix);
    let result: StillsResult | RenderResult;

    if (job.kind === "stills") {
      const out = await renderer.renderStills(sv.spec, path.join(dir, "frames"), {
        onProgress: (p) => progress(p * 0.85),
        signal: jobAbort.signal,
      });
      const frames: StillsResult["frames"] = [];
      let i = 0;
      for (const f of out.frames) {
        const url = await store.upload(f.path, mediaPaths.frame(job.project_id, sv.version, f.sceneId), "image/png");
        frames.push({ sceneId: f.sceneId, url, frame: f.frame });
        progress(0.85 + (0.15 * ++i) / out.frames.length);
      }
      result = { frames };
    } else if (job.kind === "render") {
      const quality = parseQuality(job.params);
      const voPath = await fetchVoiceover(sv.spec as VideoSpec, dir, log, deps.maxVoiceoverBytes ?? MAX_VOICEOVER_BYTES, jobAbort.signal);
      const out = await renderer.renderVideo(sv.spec, path.join(dir, "render"), {
        quality,
        onProgress: (p) => progress(p * 0.95),
        signal: jobAbort.signal,
        voPath,
      });
      const url = await store.upload(out.videoPath, mediaPaths.video(job.project_id, sv.version, quality), "video/mp4");
      progress(0.97);
      const posterUrl = await store.upload(out.posterPath, mediaPaths.poster(job.project_id, sv.version), "image/jpeg");
      progress(0.98);
      const srtUrl = out.srtPath ? await store.upload(out.srtPath, mediaPaths.srt(job.project_id, sv.version), "application/x-subrip") : null;
      result = {
        url,
        posterUrl,
        srtUrl,
        durationSec: Math.round(out.probe.durationSec * 1000) / 1000,
        width: out.probe.width,
        height: out.probe.height,
      };
      log.info("render stats", { ...out.timings, loudnessLUFS: out.loudnessLUFS, truePeakDb: out.truePeakDb, encodedTruePeakDb: out.encodedTruePeakDb, quality });
    } else {
      throw new PermanentError(`unknown job kind ${JSON.stringify((job as { kind: unknown }).kind)}`);
    }

    const owned = await db.completeJob(job.id, result);
    if (!owned) {
      log.warn("job completed but this worker no longer holds the lock; result discarded");
      return { status: "lost", error: "lock lost" };
    }
    log.info("job done", { ms: Date.now() - t0 });
    return { status: "done", result };
  } catch (e) {
    const msg = errorMessage(e);
    if (cancelled) {
      log.warn("job stopped: cancelled or recovered by someone else", { err: msg });
      return { status: "lost", error: "job cancelled" };
    }
    if (deps.signal?.aborted) {
      // Shutdown mid-job: hand it back without spending an attempt.
      await db.releaseJob(job.id, `worker shut down during job: ${msg}`).catch(() => {});
      log.warn("job released on shutdown", { err: msg });
      return { status: "queued", error: msg };
    }
    if (isBrowserGone(e) && !browserRequeued.has(job.id)) {
      // The shared browser was gone (e.g. killed while idle): restart it and hand the job back
      // without spending an attempt, once per job.
      browserRequeued.add(job.id);
      await renderer.resetBrowser();
      if (await db.releaseJob(job.id, `browser restarted: ${msg}`).catch(() => false)) {
        log.warn("browser was gone; restarted it and requeued the job", { err: msg });
        return { status: "queued", error: msg };
      }
    }
    // Restart the browser BEFORE requeueing, so the retry is claimable right away and there is
    // never a gap where the job sits queued with no running job (the backend reads that as
    // "worker down").
    await renderer.resetBrowser();
    const outcome = await db.failJob(job.id, msg, { retry: !isPermanent(e) });
    log.error("job failed", { err: e, outcome: outcome.status, ms: Date.now() - t0 });
    return { status: outcome.status, error: msg };
  } finally {
    clearInterval(hb);
    deps.signal?.removeEventListener("abort", onShutdown);
    // Failed jobs leave ~100 MB of frames and stems; never let them pile up on a small disk.
    if (!deps.keepFiles) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
