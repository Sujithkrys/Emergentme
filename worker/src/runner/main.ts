/**
 * Worker loop (`npm run worker`): one job at a time.
 * Wakes on NOTIFY jobs, polls every 2 s as a fallback, recovers stale locks at startup and every
 * few minutes, and shuts down gracefully on SIGINT/SIGTERM (the running job is cancelled and put
 * back in the queue without spending an attempt; a second signal exits immediately).
 */
import { workerEnv } from "./env.js";
import { createSql, JobsDb } from "./db.js";
import { processJob } from "./jobs.js";
import { createLogger, errorMessage } from "./log.js";
import { DEFAULT_ENTRY, loadComposeSoundtrack, Renderer } from "./render.js";
import { SupabaseMediaStore } from "./storage.js";

const RECOVER_EVERY_MS = 60_000;

async function main() {
  const env = workerEnv();
  const log = createLogger({ service: "worker", workerId: env.workerId });
  log.info("starting", { gl: env.gl, concurrency: env.concurrency, bucket: env.mediaBucket, workDir: env.workDir });

  const sql = createSql(env.databaseUrl);
  const db = new JobsDb(sql, env.workerId);
  const store = new SupabaseMediaStore(env.supabaseUrl, env.supabaseSecretKey, env.mediaBucket);
  // Specs may only reference media in our own storage (voiceover uploads, logos).
  const mediaUrlPrefix = `${env.supabaseUrl}/storage/v1/object/`;

  await sql`select 1`;
  await store.check();

  const renderer = new Renderer({
    entryPoint: process.env.WORKER_ENTRY || DEFAULT_ENTRY,
    gl: env.gl,
    concurrency: env.concurrency,
    ffmpegPath: env.ffmpegPath,
    composeSoundtrack: () => loadComposeSoundtrack(process.env.WORKER_AUDIO_MODULE || undefined),
    log,
  });
  await renderer.init();

  const recovered = await db.recoverStaleJobs();
  if (recovered.length) log.warn("recovered stale jobs", { jobs: recovered });

  const abort = new AbortController();
  let stopping = false;
  let busy = false;
  let wakeAgain = false;
  let idleResolve: (() => void) | null = null;

  const drain = async () => {
    if (busy) {
      wakeAgain = true;
      return;
    }
    busy = true;
    try {
      do {
        wakeAgain = false;
        while (!stopping) {
          const job = await db.claimJob();
          if (!job) break;
          await processJob(job, { db, store, renderer, workDir: env.workDir, log, signal: abort.signal, mediaUrlPrefix });
        }
      } while (wakeAgain && !stopping);
    } catch (e) {
      log.error("worker loop error", { err: e });
    } finally {
      busy = false;
      idleResolve?.();
    }
  };

  const stopListening = await db.listen(() => void drain(), {
    pollMs: 2000,
    onError: (e) => log.warn("LISTEN unavailable or dropped; polling only", { err: errorMessage(e) }),
  });
  const recoverTimer = setInterval(() => {
    db.recoverStaleJobs()
      .then((r) => r.length && log.warn("recovered stale jobs", { jobs: r }))
      .catch((e) => log.warn("stale recovery failed", { err: e }));
  }, RECOVER_EVERY_MS);

  log.info("ready; waiting for jobs");
  void drain();

  const shutdown = async (signal: string) => {
    if (stopping) {
      log.warn("second signal; exiting now", { signal });
      process.exit(1);
    }
    stopping = true;
    log.info("shutting down", { signal, busy });
    clearInterval(recoverTimer);
    await stopListening();
    if (busy) {
      abort.abort(new Error(`received ${signal}`));
      await new Promise<void>((r) => {
        idleResolve = r;
        setTimeout(r, 30_000);
      });
    }
    await renderer.close();
    await sql.end({ timeout: 5 });
    log.info("stopped");
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((e) => {
  createLogger({ service: "worker" }).error("fatal", { err: e });
  process.exit(1);
});
