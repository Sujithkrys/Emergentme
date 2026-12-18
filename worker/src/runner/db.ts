/**
 * Job queue on Postgres (porsager `postgres`). See docs/ARCHITECTURE.md ("Database", "Job runner").
 *
 * Every write that finishes a job is guarded by `locked_by = <this worker>` and `status = 'running'`,
 * so a job that was recovered from this worker (stale lock) and re-claimed elsewhere is never
 * overwritten by the old owner.
 */
import postgres from "postgres";
export type Sql = postgres.Sql;
type JSONValue = postgres.JSONValue;

export type JobKind = "stills" | "render";
export type JobStatus = "queued" | "running" | "done" | "error";

export interface JobRow {
  id: string;
  project_id: string;
  spec_version_id: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  params: Record<string, unknown>;
  result: unknown;
  error: string | null;
  attempts: number;
  locked_by: string | null;
  locked_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface SpecVersionRow {
  spec: unknown;
  version: number;
  project_id: string;
}

/** A job is retried once: it is requeued while attempts (incremented on claim) is below this. */
export const MAX_ATTEMPTS = 2;
/** A running job whose lock has not been refreshed for this long is considered abandoned (the
 * heartbeat runs every 15 s, so 3 min is 12 missed heartbeats). */
export const STALE_AFTER_MINUTES = 3;

export function createSql(databaseUrl: string): Sql {
  let port = "";
  try {
    port = new URL(databaseUrl).port;
  } catch {
    // leave as-is; postgres() will report a bad URL
  }
  return postgres(databaseUrl, {
    max: 4,
    idle_timeout: 30,
    connect_timeout: 10,
    onnotice: () => {},
    // Supabase's transaction pooler (port 6543) does not support prepared statements.
    prepare: port !== "6543",
  });
}

export interface FailOutcome {
  /** "queued" = requeued for a retry, "error" = gave up, "lost" = this worker no longer owned it. */
  status: "queued" | "error" | "lost";
  attempts: number;
}

export class JobsDb {
  private lastProgress = new Map<string, { at: number; value: number }>();

  constructor(
    readonly sql: Sql,
    readonly workerId: string,
    /** Minimum time between progress writes for one job. */
    readonly progressIntervalMs = 1000,
  ) {}

  /**
   * Claim the oldest queued job (per contract: FOR UPDATE SKIP LOCKED, so concurrent workers never
   * get the same row). `scope.projectId` restricts the claim to one project (tests only).
   */
  async claimJob(scope: { projectId?: string } = {}): Promise<JobRow | null> {
    const sql = this.sql;
    const rows = await sql<JobRow[]>`
      update public.jobs
         set status = 'running',
             attempts = attempts + 1,
             locked_by = ${this.workerId},
             locked_at = now(),
             progress = 0,
             error = null
       where id = (
         select id from public.jobs
          where status = 'queued'
            ${scope.projectId ? sql`and project_id = ${scope.projectId}` : sql``}
          order by created_at
          for update skip locked
          limit 1
       )
      returning *`;
    const job = rows[0] ?? null;
    if (job) this.lastProgress.delete(job.id);
    return job;
  }

  /**
   * Write progress (0..1), throttled to one write per `progressIntervalMs` per job unless `force`.
   * Also refreshes `locked_at`, which doubles as the heartbeat for stale-lock recovery.
   * Returns true if a row was written.
   */
  async updateProgress(jobId: string, progress: number, opts: { force?: boolean } = {}): Promise<boolean> {
    const value = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const now = Date.now();
    const last = this.lastProgress.get(jobId);
    if (!opts.force && last) {
      if (now - last.at < this.progressIntervalMs) return false;
      if (Math.abs(value - last.value) < 0.005) return false;
    }
    this.lastProgress.set(jobId, { at: now, value });
    const rows = await this.sql`
      update public.jobs set progress = ${value}, locked_at = now()
       where id = ${jobId} and locked_by = ${this.workerId} and status = 'running'
      returning id`;
    return rows.length > 0;
  }

  /** Refresh the lock without touching progress (long steps with no progress callbacks). */
  async heartbeat(jobId: string): Promise<boolean> {
    const rows = await this.sql`
      update public.jobs set locked_at = now()
       where id = ${jobId} and locked_by = ${this.workerId} and status = 'running'
      returning id`;
    return rows.length > 0;
  }

  async completeJob(jobId: string, result: unknown): Promise<boolean> {
    this.lastProgress.delete(jobId);
    const rows = await this.sql`
      update public.jobs
         set status = 'done', progress = 1, result = ${this.sql.json(result as JSONValue)}, error = null, locked_at = now()
       where id = ${jobId} and locked_by = ${this.workerId} and status = 'running'
      returning id`;
    return rows.length > 0;
  }

  /**
   * Record a failure. If the job has attempts left (and `retry` is not false) it goes back to
   * `queued` with the error kept for visibility and the lock cleared; otherwise `error`.
   */
  async failJob(jobId: string, error: string, opts: { retry?: boolean } = {}): Promise<FailOutcome> {
    this.lastProgress.delete(jobId);
    const retry = opts.retry !== false;
    const msg = error.slice(0, 4000);
    const rows = await this.sql<{ status: "queued" | "error"; attempts: number }[]>`
      update public.jobs
         set status = case when ${retry}::boolean and attempts < ${MAX_ATTEMPTS} then 'queued' else 'error' end,
             error = ${msg},
             locked_by = case when ${retry}::boolean and attempts < ${MAX_ATTEMPTS} then null else locked_by end,
             locked_at = case when ${retry}::boolean and attempts < ${MAX_ATTEMPTS} then null else locked_at end
       where id = ${jobId} and locked_by = ${this.workerId} and status = 'running'
      returning status, attempts`;
    const row = rows[0];
    if (!row) return { status: "lost", attempts: -1 };
    if (row.status === "queued") await this.sql`select pg_notify('jobs', ${jobId})`;
    return row;
  }

  /**
   * Running jobs whose lock is older than `olderThanMinutes` (a crashed or killed worker) are
   * requeued if they have attempts left, otherwise marked as errors. Returns what was changed.
   */
  async recoverStaleJobs(
    olderThanMinutes = STALE_AFTER_MINUTES,
    scope: { projectId?: string } = {},
  ): Promise<{ id: string; status: JobStatus }[]> {
    const sql = this.sql;
    const rows = await sql<{ id: string; status: JobStatus }[]>`
      update public.jobs
         set status = case when attempts < ${MAX_ATTEMPTS} then 'queued' else 'error' end,
             error = 'worker stopped responding (lock held by ' || coalesce(locked_by, '?') || ' expired)',
             locked_by = null,
             locked_at = null
       where status = 'running'
         and (locked_at is null or locked_at < now() - make_interval(mins => ${olderThanMinutes}::int))
         ${scope.projectId ? sql`and project_id = ${scope.projectId}` : sql``}
      returning id, status`;
    if (rows.some((r) => r.status === "queued")) await this.sql`select pg_notify('jobs', 'recovered')`;
    return [...rows];
  }

  /** Put this worker's own running jobs back (graceful shutdown mid-job). Does not use an attempt. */
  async releaseJob(jobId: string, reason: string): Promise<boolean> {
    const rows = await this.sql`
      update public.jobs
         set status = 'queued', attempts = greatest(attempts - 1, 0), locked_by = null, locked_at = null,
             progress = 0, error = ${reason}
       where id = ${jobId} and locked_by = ${this.workerId} and status = 'running'
      returning id`;
    return rows.length > 0;
  }

  async loadSpecVersion(specVersionId: string): Promise<SpecVersionRow> {
    const rows = await this.sql<SpecVersionRow[]>`
      select spec, version, project_id from public.spec_versions where id = ${specVersionId}`;
    const row = rows[0];
    if (!row) throw new Error(`spec_version ${specVersionId} not found`);
    // jsonb arrives parsed; tolerate a double-encoded string from older writers.
    const spec = typeof row.spec === "string" ? JSON.parse(row.spec) : row.spec;
    return { spec, version: row.version, project_id: row.project_id };
  }

  /**
   * Wake `onWake` on every `NOTIFY jobs` and at least every `pollMs` (fallback when LISTEN is
   * unavailable, e.g. behind a transaction pooler). Returns a stop function.
   */
  async listen(onWake: (reason: "notify" | "poll") => void, opts: { pollMs?: number; onError?: (e: Error) => void } = {}) {
    const pollMs = opts.pollMs ?? 2000;
    let unlisten: (() => Promise<void>) | null = null;
    try {
      const req = await this.sql.listen(
        "jobs",
        () => onWake("notify"),
        undefined,
        (e) => opts.onError?.(e),
      );
      unlisten = () => req.unlisten();
    } catch (e) {
      opts.onError?.(e as Error);
    }
    const timer = setInterval(() => onWake("poll"), pollMs);
    return async () => {
      clearInterval(timer);
      if (unlisten) await unlisten().catch(() => {});
    };
  }
}
