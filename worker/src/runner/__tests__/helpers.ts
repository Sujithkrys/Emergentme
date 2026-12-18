/** Test helpers: real local Postgres (DATABASE_URL from the repo .env), skipped when unreachable. */
import postgres from "postgres";
import { getFixture } from "@mintframe/spec";
import { loadDotenv } from "../env.js";
import { createSql, type Sql } from "../db.js";

loadDotenv();

export async function connectOrNull(): Promise<Sql | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const sql = createSql(url);
  try {
    await Promise.race([sql`select 1 from public.jobs limit 1`, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10_000))]);
    return sql;
  } catch (e) {
    console.warn(`[runner tests] Postgres not reachable (${e instanceof Error ? e.message : String(e)}); DB tests skip`);
    await sql.end({ timeout: 1 }).catch(() => {});
    return null;
  }
}

/** One project + spec_version per test file; everything is deleted (cascade) in cleanup(). */
export async function makeProject(sql: Sql, fixture: "ledgerly" | "nimbus-ai" | "pulseboard" = "pulseboard") {
  const spec = getFixture(fixture);
  const [project] = await sql<{ id: string }[]>`
    insert into public.projects (title, prompt) values ('runner-test', 'runner test fixture') returning id`;
  const [sv] = await sql<{ id: string }[]>`
    insert into public.spec_versions (project_id, version, spec, source)
    values (${project!.id}, 1, ${sql.json(spec as unknown as postgres.JSONValue)}, 'director') returning id`;
  return { projectId: project!.id, specVersionId: sv!.id, spec };
}

export async function insertJob(sql: Sql, p: { projectId: string; specVersionId: string }, kind: "stills" | "render", params: object = {}) {
  const [job] = await sql<{ id: string }[]>`
    insert into public.jobs (project_id, spec_version_id, kind, params)
    values (${p.projectId}, ${p.specVersionId}, ${kind}, ${sql.json(params as postgres.JSONValue)}) returning id`;
  return job!.id;
}

export async function getJob(sql: Sql, id: string) {
  const [row] = await sql`select * from public.jobs where id = ${id}`;
  return row!;
}

export async function cleanup(sql: Sql, projectId: string) {
  await sql`delete from public.projects where id = ${projectId}`;
}
