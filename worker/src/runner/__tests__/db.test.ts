import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { JobsDb, MAX_ATTEMPTS } from "../db.js";
import { cleanup, connectOrNull, getJob, insertJob, makeProject } from "./helpers.js";

const sql = await connectOrNull();
if (!sql) console.warn("[runner db tests] DATABASE_URL not reachable; skipping");

describe.skipIf(!sql)("JobsDb against local Postgres", () => {
  const s = sql!;
  let p: Awaited<ReturnType<typeof makeProject>>;
  const a = () => new JobsDb(s, "test-worker-a", 1000);
  const b = () => new JobsDb(s, "test-worker-b", 1000);

  beforeAll(async () => {
    p = await makeProject(s);
  });
  beforeEach(async () => {
    await s`delete from public.jobs where project_id = ${p.projectId}`;
  });
  afterAll(async () => {
    if (p) await cleanup(s, p.projectId);
    await s.end({ timeout: 5 });
  });

  it("claims the oldest queued job and marks it running", async () => {
    const first = await insertJob(s, p, "stills");
    await insertJob(s, p, "render", { quality: "preview" });
    const db = a();
    const job = await db.claimJob({ projectId: p.projectId });
    expect(job?.id).toBe(first);
    expect(job?.status).toBe("running");
    expect(job?.attempts).toBe(1);
    expect(job?.locked_by).toBe("test-worker-a");
    expect(job?.locked_at).toBeInstanceOf(Date);
    expect(job?.params).toEqual({});
    const second = await db.claimJob({ projectId: p.projectId });
    expect(second?.kind).toBe("render");
    expect(second?.params).toEqual({ quality: "preview" });
    expect(await db.claimJob({ projectId: p.projectId })).toBeNull();
  });

  it("never hands the same job to two workers (FOR UPDATE SKIP LOCKED)", async () => {
    await insertJob(s, p, "stills");
    const results = await Promise.all([a().claimJob({ projectId: p.projectId }), b().claimJob({ projectId: p.projectId })]);
    expect(results.filter(Boolean)).toHaveLength(1);

    await s`delete from public.jobs where project_id = ${p.projectId}`;
    const ids = await Promise.all([insertJob(s, p, "stills"), insertJob(s, p, "render")]);
    const claims = await Promise.all([a().claimJob({ projectId: p.projectId }), b().claimJob({ projectId: p.projectId })]);
    expect(new Set(claims.map((c) => c?.id))).toEqual(new Set(ids));
  });

  it("throttles progress writes and refreshes the lock", async () => {
    const id = await insertJob(s, p, "render");
    const db = a();
    await db.claimJob({ projectId: p.projectId });
    expect(await db.updateProgress(id, 0.1)).toBe(true);
    expect(await db.updateProgress(id, 0.2)).toBe(false); // within the interval
    expect((await getJob(s, id)).progress).toBeCloseTo(0.1);
    expect(await db.updateProgress(id, 0.3, { force: true })).toBe(true);
    expect((await getJob(s, id)).progress).toBeCloseTo(0.3);
    expect(await db.updateProgress(id, 7, { force: true })).toBe(true); // clamped
    expect((await getJob(s, id)).progress).toBe(1);
    // another worker cannot write progress for a job it does not hold
    expect(await b().updateProgress(id, 0.5, { force: true })).toBe(false);
  });

  it("completes with a result, only for the lock holder", async () => {
    const id = await insertJob(s, p, "stills");
    const db = a();
    await db.claimJob({ projectId: p.projectId });
    expect(await b().completeJob(id, { frames: [] })).toBe(false);
    const result = { frames: [{ sceneId: "s1", url: "http://x/s1.png", frame: 51 }] };
    expect(await db.completeJob(id, result)).toBe(true);
    const row = await getJob(s, id);
    expect(row.status).toBe("done");
    expect(row.progress).toBe(1);
    expect(row.result).toEqual(result);
    expect(row.error).toBeNull();
    // a finished job cannot be completed or failed again
    expect(await db.completeJob(id, {})).toBe(false);
    expect((await db.failJob(id, "late")).status).toBe("lost");
  });

  it("retries a failed job once, then marks it as an error", async () => {
    expect(MAX_ATTEMPTS).toBe(2);
    const id = await insertJob(s, p, "render");
    const db = a();
    await db.claimJob({ projectId: p.projectId });
    expect(await db.failJob(id, "boom 1")).toEqual({ status: "queued", attempts: 1 });
    let row = await getJob(s, id);
    expect(row.status).toBe("queued");
    expect(row.error).toBe("boom 1");
    expect(row.locked_by).toBeNull();
    expect(row.locked_at).toBeNull();

    const again = await b().claimJob({ projectId: p.projectId });
    expect(again?.id).toBe(id);
    expect(again?.attempts).toBe(2);
    expect(again?.error).toBeNull();
    expect(await b().failJob(id, "boom 2")).toEqual({ status: "error", attempts: 2 });
    row = await getJob(s, id);
    expect(row.status).toBe("error");
    expect(row.error).toBe("boom 2");
    expect(await db.claimJob({ projectId: p.projectId })).toBeNull();
  });

  it("does not retry permanent failures", async () => {
    const id = await insertJob(s, p, "stills");
    const db = a();
    await db.claimJob({ projectId: p.projectId });
    expect(await db.failJob(id, "spec is invalid", { retry: false })).toEqual({ status: "error", attempts: 1 });
  });

  it("recovers stale running jobs", async () => {
    const fresh = await insertJob(s, p, "stills");
    const staleRetry = await insertJob(s, p, "stills");
    const staleDead = await insertJob(s, p, "render");
    await s`update public.jobs set status = 'running', attempts = 1, locked_by = 'gone', locked_at = now() where id = ${fresh}`;
    await s`update public.jobs set status = 'running', attempts = 1, locked_by = 'gone', locked_at = now() - interval '20 minutes' where id = ${staleRetry}`;
    await s`update public.jobs set status = 'running', attempts = 2, locked_by = 'gone', locked_at = now() - interval '20 minutes' where id = ${staleDead}`;
    const changed = await a().recoverStaleJobs(15, { projectId: p.projectId });
    expect(new Map(changed.map((c) => [c.id, c.status]))).toEqual(
      new Map([
        [staleRetry, "queued"],
        [staleDead, "error"],
      ]),
    );
    expect((await getJob(s, fresh)).status).toBe("running");
    const r = await getJob(s, staleRetry);
    expect(r.locked_by).toBeNull();
    expect(r.error).toMatch(/gone/);
  });

  it("releases a job on shutdown without spending an attempt", async () => {
    const id = await insertJob(s, p, "render");
    const db = a();
    await db.claimJob({ projectId: p.projectId });
    expect(await db.releaseJob(id, "shutdown")).toBe(true);
    const row = await getJob(s, id);
    expect(row.status).toBe("queued");
    expect(row.attempts).toBe(0);
  });

  it("loads a spec version", async () => {
    const db = a();
    const sv = await db.loadSpecVersion(p.specVersionId);
    expect(sv.version).toBe(1);
    expect(sv.project_id).toBe(p.projectId);
    expect(sv.spec).toEqual(p.spec);
    await expect(db.loadSpecVersion("00000000-0000-0000-0000-000000000000")).rejects.toThrow(/not found/);
  });

  it("wakes on NOTIFY jobs and on the polling fallback", async () => {
    const db = a();
    const reasons: string[] = [];
    const stop = await db.listen((r) => reasons.push(r), { pollMs: 300 });
    try {
      await insertJob(s, p, "stills"); // trigger fires pg_notify('jobs', id)
      const t0 = Date.now();
      while (!(reasons.includes("notify") && reasons.includes("poll")) && Date.now() - t0 < 5000) {
        await new Promise((r) => setTimeout(r, 50));
      }
      expect(reasons).toContain("notify");
      expect(reasons).toContain("poll");
    } finally {
      await stop();
    }
  });
});
