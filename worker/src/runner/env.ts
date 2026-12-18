/**
 * Environment for the worker. Loads the repo-root `.env` (path relative to this file, so it works
 * from any cwd) and falls back to `.env.example` for keys that are still missing. Real environment
 * variables always win (dotenv never overrides), which is how hosted deploys pass secrets.
 */
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import type { OpenGlRenderer } from "@remotion/renderer";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** worker/src/runner -> repo root */
export const REPO_ROOT = path.resolve(HERE, "..", "..", "..");
export const WORKER_ROOT = path.resolve(HERE, "..", "..");

let loaded = false;
export function loadDotenv(): void {
  if (loaded) return;
  loaded = true;
  config({ path: path.join(REPO_ROOT, ".env"), quiet: true });
  config({ path: path.join(REPO_ROOT, ".env.example"), quiet: true });
}

const GL_VALUES = ["swangle", "angle", "egl", "swiftshader", "vulkan", "angle-egl"] as const;

/**
 * OpenGL backend for headless Chrome.
 * - Windows/macOS: "angle" (ANGLE on the real GPU; D3D11 on Windows). Remotion recommends it for
 *   GPU-accelerated CSS effects (blur, shadows, filters) that our scenes use heavily.
 * - Linux (Docker/Railway, no GPU): "swangle" (ANGLE over SwiftShader, software, deterministic).
 * Override with RENDER_GL.
 */
export function defaultGl(): OpenGlRenderer {
  return process.platform === "linux" ? "swangle" : "angle";
}

/** Frames rendered in parallel. ~cores-2 leaves room for the encoder and the OS (6 on 8 cores). */
export function defaultConcurrency(): number {
  const cores = os.availableParallelism?.() ?? os.cpus().length;
  return Math.max(1, Math.min(8, cores - 2));
}

export interface RenderEnv {
  gl: OpenGlRenderer;
  concurrency: number;
  /** Optional explicit ffmpeg binary (otherwise Remotion's bundled ffmpeg). */
  ffmpegPath: string | null;
  /** Where job working files go. */
  workDir: string;
}

export interface WorkerEnv extends RenderEnv {
  databaseUrl: string;
  supabaseUrl: string;
  supabaseSecretKey: string;
  mediaBucket: string;
  workerId: string;
}

function str(name: string): string | null {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : null;
}

export function renderEnv(): RenderEnv {
  loadDotenv();
  const glRaw = str("RENDER_GL");
  if (glRaw && !(GL_VALUES as readonly string[]).includes(glRaw)) {
    throw new Error(`RENDER_GL must be one of ${GL_VALUES.join(", ")} (got "${glRaw}")`);
  }
  const concRaw = str("WORKER_CONCURRENCY");
  const concurrency = concRaw ? Number.parseInt(concRaw, 10) : defaultConcurrency();
  if (!Number.isFinite(concurrency) || concurrency < 1) {
    throw new Error(`WORKER_CONCURRENCY must be a positive integer (got "${concRaw}")`);
  }
  return {
    gl: (glRaw as OpenGlRenderer | null) ?? defaultGl(),
    concurrency,
    ffmpegPath: str("FFMPEG_PATH"),
    workDir: str("WORKER_WORK_DIR") ?? path.join(WORKER_ROOT, ".cache", "jobs"),
  };
}

/** Full worker config; throws one error listing every missing required variable. */
export function workerEnv(): WorkerEnv {
  loadDotenv();
  const required = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;
  const missing = required.filter((k) => !str(k));
  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        `Set them in ${path.join(REPO_ROOT, ".env")} (see .env.example; local values come from \`npx supabase status\`).`,
    );
  }
  const supabaseUrl = str("SUPABASE_URL")!.replace(/\/+$/, "");
  try {
    new URL(supabaseUrl);
  } catch {
    throw new Error(`SUPABASE_URL is not a valid URL: ${supabaseUrl}`);
  }
  return {
    ...renderEnv(),
    databaseUrl: str("DATABASE_URL")!,
    supabaseUrl,
    supabaseSecretKey: str("SUPABASE_SECRET_KEY")!,
    mediaBucket: str("MEDIA_BUCKET") ?? "media",
    workerId: str("WORKER_ID") ?? `${os.hostname()}-${process.pid}`,
  };
}
