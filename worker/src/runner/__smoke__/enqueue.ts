// Dev helper: enqueue a job for a fixture against the real DB and wait for it.
//   npx tsx src/runner/__smoke__/enqueue.ts <stills|render> [fixture] [preview|final]
import postgres from "postgres";
import { getFixture, type FixtureName } from "@mintframe/spec";
import { loadDotenv } from "../env.js";
loadDotenv();
const [kind = "stills", fixture = "pulseboard", quality = "preview"] = process.argv.slice(2);
const sql = postgres(process.env.DATABASE_URL!, { onnotice: () => {} });
const spec = getFixture(fixture as FixtureName);
const [p] = await sql`insert into public.projects (title, prompt) values ('runner-enqueue', 'dev enqueue') returning id`;
const [sv] = await sql`insert into public.spec_versions (project_id, version, spec, source) values (${p!.id}, 1, ${sql.json(spec as never)}, 'director') returning id`;
const params = kind === "render" ? { quality } : {};
const [job] = await sql`insert into public.jobs (project_id, spec_version_id, kind, params) values (${p!.id}, ${sv!.id}, ${kind}, ${sql.json(params)}) returning id`;
console.log(JSON.stringify({ projectId: p!.id, jobId: job!.id }));
const t0 = Date.now();
let last = "";
for (;;) {
  const [r] = await sql`select status, progress, attempts, error, result from public.jobs where id = ${job!.id}`;
  const line = `${r!.status} ${Number(r!.progress).toFixed(2)}`;
  if (line !== last) console.log(((Date.now() - t0) / 1000).toFixed(1) + "s", line);
  last = line;
  if (r!.status === "done" || r!.status === "error") {
    console.log(JSON.stringify({ status: r!.status, attempts: r!.attempts, error: r!.error, result: r!.result }, null, 1));
    break;
  }
  await new Promise((res) => setTimeout(res, 1000));
}
await sql.end();
