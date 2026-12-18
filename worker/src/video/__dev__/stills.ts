/**
 * Dev check: bundle once, then render the hero frame of every scene for each job into out/stills/.
 *
 *   npx tsx src/video/__dev__/stills.ts                     all jobs, hero frames
 *   npx tsx src/video/__dev__/stills.ts --mid               plus mid-animation frames
 *   npx tsx src/video/__dev__/stills.ts --jobs ledgerly,pulseboard --scenes s3,s7 --scale 0.5
 *
 * Jobs: ledgerly, ledgerly-9x16, ledgerly-1x1, nimbus-ai, pulseboard, stress, stress-9x16, stress-1x1.
 * Default jobs: the five fixture jobs (add stress jobs with --jobs or --all).
 */
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { buildSchedules, buildTimeline, getFixture, type VideoSpec } from "@mintframe/spec";
import { COMPOSITION_ID, PUBLIC_DIR, VIDEO_ENTRY } from "../composition";
import { stressSpec } from "./stress";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.resolve(here, "../../..");
const outRoot = path.join(workerDir, "out", "stills");

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? "") : null;
}
const has = (name: string) => process.argv.includes(`--${name}`);

function withAspect(spec: VideoSpec, aspect: VideoSpec["meta"]["aspect"]): VideoSpec {
  return { ...spec, meta: { ...spec.meta, aspect } };
}

const JOBS: Record<string, () => VideoSpec> = {
  ledgerly: () => getFixture("ledgerly"),
  "ledgerly-9x16": () => withAspect(getFixture("ledgerly"), "9:16"),
  "ledgerly-1x1": () => withAspect(getFixture("ledgerly"), "1:1"),
  "nimbus-ai": () => getFixture("nimbus-ai"),
  pulseboard: () => getFixture("pulseboard"),
  stress: () => stressSpec(),
  "stress-9x16": () => withAspect(stressSpec(), "9:16"),
  "stress-1x1": () => withAspect(stressSpec(), "1:1"),
};

/** Interesting local frames for a scene besides the hero frame (mid-animation). */
function midFrames(spec: VideoSpec, i: number, hero: number): { tag: string; frame: number }[] {
  const sched = buildSchedules(spec)[i]!;
  const out: { tag: string; frame: number }[] = [{ tag: "mid", frame: Math.max(1, Math.round(hero * 0.5)) }];
  if (sched.type === "feature-demo") {
    sched.actions.forEach((a, k) => out.push({ tag: `act${k}`, frame: Math.min(sched.durationInFrames - 1, (a.highlightFrame ?? a.release ?? a.arrive) + 4) }));
    if (sched.zoom) out.push({ tag: "zoom", frame: sched.zoom.peak + 2 });
  } else if (sched.type === "prompt") {
    out.push({ tag: "submit", frame: sched.submitFrame + 1 });
  } else if (sched.type === "agent-working") {
    out.push({ tag: "active", frame: sched.activeFrames[1]! + 3 });
  } else if (sched.type === "cta") {
    out.push({ tag: "click", frame: sched.clickFrame + 2 });
  } else if (sched.type === "stat") {
    out.push({ tag: "count", frame: Math.round((sched.countStart + sched.countEnd) / 2) });
  } else if (sched.type === "logo-outro") {
    out.push({ tag: "fade", frame: sched.durationInFrames - 4 });
  } else if (sched.type === "logo-reveal") {
    out.push({ tag: "hit", frame: 3 });
  }
  return out;
}

async function main() {
  const jobNames = (arg("jobs") ?? (has("all") ? Object.keys(JOBS).join(",") : "ledgerly,ledgerly-9x16,ledgerly-1x1,nimbus-ai,pulseboard"))
    .split(",")
    .filter(Boolean);
  const sceneFilter = arg("scenes")?.split(",").filter(Boolean) ?? null;
  const scale = Number(arg("scale") ?? "1");
  const mid = has("mid");
  for (const j of jobNames) if (!JOBS[j]) throw new Error(`unknown job ${j}; use ${Object.keys(JOBS).join(", ")}`);

  const t0 = Date.now();
  console.log("bundling…");
  const serveUrl = await bundle({
    entryPoint: path.join(workerDir, VIDEO_ENTRY),
    publicDir: path.join(workerDir, PUBLIC_DIR),
  });
  console.log(`bundled in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const browser = await openBrowser("chrome");
  let count = 0;
  try {
    for (const job of jobNames) {
      const spec = JOBS[job]!();
      const inputProps = { spec };
      const composition = await selectComposition({ serveUrl, id: COMPOSITION_ID, inputProps, puppeteerInstance: browser });
      const tl = buildTimeline(spec);
      const dir = path.join(outRoot, job);
      fs.mkdirSync(dir, { recursive: true });
      for (const [i, s] of tl.scenes.entries()) {
        if (sceneFilter && !sceneFilter.includes(s.id)) continue;
        const frames = [{ tag: "hero", frame: s.heroFrame }, ...(mid ? midFrames(spec, i, s.heroFrame) : [])];
        for (const f of frames) {
          const output = path.join(dir, `${s.id}-${s.type}-${f.tag}.png`);
          await renderStill({ composition, serveUrl, output, frame: s.from + f.frame, inputProps, imageFormat: "png", scale, puppeteerInstance: browser, overwrite: true });
          count++;
          console.log(`${job} ${s.id} ${s.type} ${f.tag} @${s.from + f.frame} -> ${path.relative(workerDir, output)}`);
        }
      }
    }
  } finally {
    await browser.close({ silent: true });
  }
  console.log(`${count} stills in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
