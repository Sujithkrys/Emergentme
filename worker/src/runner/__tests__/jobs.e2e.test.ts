/**
 * End to end: a queued job in local Postgres -> processJob with the smoke composition and stub
 * soundtrack -> uploads to local Supabase Storage -> job row done with the contract result.
 * Skips when Postgres is unreachable; uses LocalMediaStore when Storage is not configured.
 * Set SKIP_RENDER_TESTS=1 to skip (renders take a minute or two).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JobsDb } from "../db.js";
import { defaultGl } from "../env.js";
import { processJob, type RenderResult, type StillsResult } from "../jobs.js";
import { silentLogger } from "../log.js";
import { Renderer } from "../render.js";
import { LocalMediaStore, SupabaseMediaStore, type MediaStore } from "../storage.js";
import { SMOKE_ENTRY, smokeSoundtrack } from "../__smoke__/paths.js";
import { cleanup, connectOrNull, getJob, insertJob, makeProject } from "./helpers.js";

const sql = process.env.SKIP_RENDER_TESTS ? null : await connectOrNull();
const supabaseUrl = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const bucket = process.env.MEDIA_BUCKET || "media";

let store: MediaStore;
let usingSupabase = false;
if (supabaseUrl && secret) {
  const s = new SupabaseMediaStore(supabaseUrl, secret, bucket);
  try {
    await s.check();
    store = s;
    usingSupabase = true;
  } catch {
    store = new LocalMediaStore(fs.mkdtempSync(path.join(os.tmpdir(), "mint-store-")));
  }
} else {
  store = new LocalMediaStore(fs.mkdtempSync(path.join(os.tmpdir(), "mint-store-")));
}

async function head(url: string) {
  if (!url.startsWith("http")) return { ok: fs.existsSync(new URL(url)), type: null as string | null };
  const r = await fetch(url);
  await r.arrayBuffer();
  return { ok: r.ok, type: r.headers.get("content-type") };
}

console.info(`[runner e2e] store: ${usingSupabase ? "supabase storage" : "local folder"}`);

describe.skipIf(!sql)("processJob end to end (smoke composition)", () => {
  const s = sql!;
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "mint-jobs-"));
  const db = new JobsDb(s, "test-e2e-worker", 200);
  const renderer = new Renderer({
    entryPoint: SMOKE_ENTRY,
    gl: defaultGl(),
    concurrency: 4,
    composeSoundtrack: smokeSoundtrack,
    log: silentLogger,
  });
  let p: Awaited<ReturnType<typeof makeProject>>;

  beforeAll(async () => {
    p = await makeProject(s, "pulseboard");
    await renderer.init();
  }, 240_000);

  afterAll(async () => {
    await renderer.close();
    if (p && usingSupabase) {
      const c = createClient(supabaseUrl!, secret!, { auth: { persistSession: false } });
      const prefix = `${p.projectId}/v1`;
      const frames = await c.storage.from(bucket).list(`${prefix}/frames`);
      const top = await c.storage.from(bucket).list(prefix);
      const paths = [
        ...(frames.data ?? []).map((f) => `${prefix}/frames/${f.name}`),
        ...(top.data ?? []).filter((f) => f.id).map((f) => `${prefix}/${f.name}`),
      ];
      if (paths.length) await c.storage.from(bucket).remove(paths);
    }
    if (p) await cleanup(s, p.projectId);
    await s.end({ timeout: 5 });
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it("stills job: one PNG per scene at its hero frame, uploaded", async () => {
    const id = await insertJob(s, p, "stills");
    const job = await db.claimJob({ projectId: p.projectId });
    expect(job?.id).toBe(id);
    const out = await processJob(job!, { db, store, renderer, workDir, log: silentLogger });
    expect(out.status).toBe("done");
    const row = await getJob(s, id);
    expect(row.status).toBe("done");
    expect(row.progress).toBe(1);
    const result = row.result as StillsResult;
    expect(result.frames.map((f) => f.sceneId)).toEqual(p.spec.scenes.map((sc) => sc.id));
    expect(result.frames[0]!.url).toContain(`${p.projectId}/v1/frames/s1.png`);
    const h = await head(result.frames[0]!.url);
    expect(h.ok).toBe(true);
    if (usingSupabase) expect(h.type).toBe("image/png");
  }, 300_000);

  it("render job (preview): muxed mp4 + poster + srt with the contract result", async () => {
    const id = await insertJob(s, p, "render", { quality: "preview" });
    const job = await db.claimJob({ projectId: p.projectId });
    expect(job?.id).toBe(id);
    const out = await processJob(job!, { db, store, renderer, workDir, log: silentLogger });
    expect(out.status).toBe("done");
    const row = await getJob(s, id);
    expect(row.status).toBe("done");
    const r = row.result as RenderResult;
    expect(Object.keys(r).sort()).toEqual(["durationSec", "height", "posterUrl", "srtUrl", "url", "width"]);
    expect(r.durationSec).toBeCloseTo(24, 1);
    expect([r.width, r.height]).toEqual([540, 960]); // 9:16 1080p at scale 0.5
    expect(r.url).toContain(`${p.projectId}/v1/video-preview.mp4`);
    expect(r.posterUrl).toContain(`${p.projectId}/v1/poster.jpg`);
    expect(r.srtUrl).toContain(`${p.projectId}/v1/vo-script.srt`);
    const v = await head(r.url);
    expect(v.ok).toBe(true);
    if (usingSupabase) expect(v.type).toBe("video/mp4");
    const poster = await head(r.posterUrl);
    expect(poster.ok).toBe(true);
    if (usingSupabase) expect(poster.type).toBe("image/jpeg");
  }, 600_000);

  it("invalid spec fails permanently without a retry", async () => {
    const [sv] = await s<{ id: string }[]>`
      insert into public.spec_versions (project_id, version, spec, source)
      values (${p.projectId}, 2, ${s.json({ version: 1, scenes: [] })}, 'edit') returning id`;
    const id = await insertJob(s, { projectId: p.projectId, specVersionId: sv!.id }, "stills");
    const job = await db.claimJob({ projectId: p.projectId });
    const out = await processJob(job!, { db, store, renderer, workDir, log: silentLogger });
    expect(out.status).toBe("error");
    const row = await getJob(s, id);
    expect(row.status).toBe("error");
    expect(row.attempts).toBe(1);
    expect(row.error).toMatch(/spec is invalid/);
  }, 120_000);
});
