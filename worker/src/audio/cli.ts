/**
 * npm run audio -- --fixture ledgerly --out worker/out/audio
 * npm run audio -- --fixture all --out out/audio          (one sub-folder per fixture)
 * npm run audio -- --spec path/to/spec.json --out out/audio/custom [--vo voice.wav] [--stems]
 *
 * Relative paths resolve against the directory npm was started from (INIT_CWD), else the current directory.
 */
import { readFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { FIXTURE_NAMES, buildTimeline, getFixture, validateSpec, type VideoSpec } from "@mintframe/spec";
import { composeSoundtrack } from "./index.js";

function args(argv: string[]): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      out[a.slice(2)] = next;
      i++;
    } else out[a.slice(2)] = true;
  }
  return out;
}

const base = process.env.INIT_CWD || process.cwd();
const abs = (p: string): string => (isAbsolute(p) ? p : resolve(base, p));

async function run(name: string, spec: VideoSpec, outDir: string, voPath: string | undefined, stems: boolean): Promise<void> {
  const timeline = buildTimeline(spec);
  const res = await composeSoundtrack(spec, timeline, { outDir, voPath, stems });
  console.log(
    JSON.stringify(
      {
        name,
        wavPath: res.wavPath,
        srtPath: res.srtPath,
        loudnessLUFS: res.loudnessLUFS,
        truePeakDb: res.truePeakDb,
        durationSec: res.durationSec,
        normalization: res.normalization,
        internal: res.internal,
        stems: res.stems,
        timingsMs: res.timingsMs,
      },
      null,
      2,
    ),
  );
}

async function main(): Promise<void> {
  const a = args(process.argv.slice(2));
  const out = typeof a.out === "string" ? abs(a.out) : abs("out/audio");
  const vo = typeof a.vo === "string" ? abs(a.vo) : undefined;
  const stems = a.stems === true;
  if (typeof a.spec === "string") {
    const raw = JSON.parse(readFileSync(abs(a.spec), "utf8")) as unknown;
    const v = validateSpec(raw);
    if (!v.ok || !v.spec) throw new Error(`spec is invalid:\n${v.errors.join("\n")}`);
    await run("spec", v.spec as VideoSpec, out, vo, stems);
    return;
  }
  const fx = typeof a.fixture === "string" ? a.fixture : "ledgerly";
  const names = fx === "all" ? [...FIXTURE_NAMES] : [fx];
  for (const n of names) {
    if (!(FIXTURE_NAMES as readonly string[]).includes(n)) throw new Error(`unknown fixture "${n}" (have: ${FIXTURE_NAMES.join(", ")})`);
    const spec = getFixture(n as (typeof FIXTURE_NAMES)[number]);
    await run(n, spec, names.length > 1 ? join(out, n) : out, vo, stems);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.stack ?? e.message : e);
  process.exit(1);
});
