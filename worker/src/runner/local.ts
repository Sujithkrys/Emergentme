/**
 * Local render without the DB or storage (development and integration checks).
 *
 *   npm run render:local -- --fixture ledgerly [--aspect 9:16] [--resolution 720p]
 *                           [--quality preview|final] [--out worker/out/local]
 *   npm run render:local -- --spec path/to/spec.json ...
 *
 * Other flags: --stills-only, --no-stills, --entry <remotion entry>, --audio <module exporting
 * composeSoundtrack>, --smoke (use the runner's smoke composition + stub soundtrack),
 * --gl <angle|swangle|...>, --concurrency <n>, --force (render even if lint reports errors).
 *
 * Writes: frames/<sceneId>.png, silent.mp4, audio/*, video.mp4 (or video-preview.mp4), poster.jpg,
 * vo-script.srt (if the sound engine writes one), spec.json, timeline.json, result.json.
 * Relative --out paths resolve against the directory npm was started from.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { getFixture, FIXTURE_NAMES, validateSpec, type FixtureName, type VideoSpec } from "@mintframe/spec";
import { renderEnv, WORKER_ROOT } from "./env.js";
import { createLogger } from "./log.js";
import { DEFAULT_AUDIO_MODULE, DEFAULT_ENTRY, loadComposeSoundtrack, Renderer, type RenderQuality } from "./render.js";
import { SMOKE_ENTRY, smokeSoundtrack } from "./__smoke__/paths.js";

const ASPECTS = ["16:9", "9:16", "1:1"] as const;
const RESOLUTIONS = ["720p", "1080p"] as const;

function fail(msg: string): never {
  process.stderr.write(`render:local: ${msg}\n`);
  process.exit(2);
}

async function main() {
  const { values } = parseArgs({
    options: {
      fixture: { type: "string" },
      spec: { type: "string" },
      aspect: { type: "string" },
      resolution: { type: "string" },
      quality: { type: "string", default: "final" },
      out: { type: "string" },
      entry: { type: "string" },
      audio: { type: "string" },
      smoke: { type: "boolean", default: false },
      "stills-only": { type: "boolean", default: false },
      "no-stills": { type: "boolean", default: false },
      gl: { type: "string" },
      concurrency: { type: "string" },
      force: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
    allowPositionals: false,
  });
  if (values.help) {
    process.stdout.write((await fs.readFile(new URL(import.meta.url), "utf8")).split("*/")[0]!.replace(/^\/\*\*?/, "") + "\n");
    return;
  }
  const baseCwd = process.env.INIT_CWD || process.cwd();

  let raw: unknown;
  let name: string;
  if (values.spec) {
    const file = path.resolve(baseCwd, values.spec);
    raw = JSON.parse(await fs.readFile(file, "utf8"));
    name = path.basename(file, path.extname(file));
  } else {
    const fx = values.fixture ?? "ledgerly";
    if (!(FIXTURE_NAMES as string[]).includes(fx)) fail(`unknown fixture "${fx}" (have: ${FIXTURE_NAMES.join(", ")})`);
    raw = getFixture(fx as FixtureName);
    name = fx;
  }
  const spec = raw as VideoSpec;
  if (values.aspect) {
    if (!(ASPECTS as readonly string[]).includes(values.aspect)) fail(`--aspect must be one of ${ASPECTS.join(", ")}`);
    spec.meta.aspect = values.aspect as VideoSpec["meta"]["aspect"];
    name += `-${values.aspect.replace(":", "x")}`;
  }
  if (values.resolution) {
    if (!(RESOLUTIONS as readonly string[]).includes(values.resolution)) fail(`--resolution must be one of ${RESOLUTIONS.join(", ")}`);
    spec.meta.resolution = values.resolution as VideoSpec["meta"]["resolution"];
  }
  const quality = values.quality as RenderQuality;
  if (quality !== "final" && quality !== "preview") fail(`--quality must be preview or final`);

  const check = validateSpec(spec);
  for (const w of check.warnings) process.stderr.write(`warning: ${w}\n`);
  if (!check.ok) {
    for (const e of check.errors) process.stderr.write(`error: ${e}\n`);
    if (!values.force) fail(`spec has ${check.errors.length} error(s); use --force to render anyway`);
  }

  const outDir = path.resolve(baseCwd, values.out ?? path.join(WORKER_ROOT, "out", "local", name));
  await fs.mkdir(outDir, { recursive: true });

  const env = renderEnv();
  if (values.gl) process.env.RENDER_GL = values.gl;
  const gl = values.gl ? renderEnv().gl : env.gl;
  const concurrency = values.concurrency ? Number.parseInt(values.concurrency, 10) : env.concurrency;
  const log = createLogger({ service: "render:local", name });

  const entryPoint = values.smoke ? SMOKE_ENTRY : path.resolve(baseCwd, values.entry ?? DEFAULT_ENTRY);
  const audioModule = values.audio ? path.resolve(baseCwd, values.audio) : DEFAULT_AUDIO_MODULE;
  const renderer = new Renderer({
    entryPoint,
    gl,
    concurrency,
    ffmpegPath: env.ffmpegPath,
    composeSoundtrack: values.smoke ? smokeSoundtrack : () => loadComposeSoundtrack(audioModule),
    log,
  });

  const result: Record<string, unknown> = { name, quality, outDir, entryPoint, gl, concurrency };
  const t0 = Date.now();
  try {
    await renderer.init();
    result.bundleAndBrowserMs = Date.now() - t0;
    await fs.writeFile(path.join(outDir, "spec.json"), JSON.stringify(check.spec, null, 2));

    if (!values["no-stills"]) {
      const t = Date.now();
      const stills = await renderer.renderStills(spec, path.join(outDir, "frames"));
      await fs.writeFile(path.join(outDir, "timeline.json"), JSON.stringify(stills.timeline, null, 2));
      result.stills = stills.frames.map((f) => ({ sceneId: f.sceneId, frame: f.frame, path: f.path }));
      result.stillsMs = Date.now() - t;
      log.info("stills done", { count: stills.frames.length, ms: result.stillsMs });
    }
    if (!values["stills-only"]) {
      const t = Date.now();
      let lastPct = -10;
      const out = await renderer.renderVideo(spec, outDir, {
        quality,
        onProgress: (p) => {
          const pct = Math.floor(p * 100);
          if (pct >= lastPct + 10) {
            lastPct = pct;
            log.info("progress", { pct });
          }
        },
      });
      await fs.writeFile(path.join(outDir, "timeline.json"), JSON.stringify(out.timeline, null, 2));
      let srt: string | null = null;
      if (out.srtPath) {
        srt = path.join(outDir, "vo-script.srt");
        if (path.resolve(out.srtPath) !== srt) await fs.copyFile(out.srtPath, srt);
      }
      result.video = {
        path: out.videoPath,
        poster: out.posterPath,
        srt,
        wav: out.wavPath,
        durationSec: out.probe.durationSec,
        width: out.probe.width,
        height: out.probe.height,
        fps: out.probe.fps,
        videoCodec: out.probe.videoCodec,
        audioCodec: out.probe.audioCodec,
        loudnessLUFS: out.loudnessLUFS,
        truePeakDb: out.truePeakDb,
        encodedTruePeakDb: out.encodedTruePeakDb,
        timings: out.timings,
      };
      result.videoMs = Date.now() - t;
    }
    result.totalMs = Date.now() - t0;
    await fs.writeFile(path.join(outDir, "result.json"), JSON.stringify(result, null, 2));
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } finally {
    await renderer.close();
  }
}

main().catch((e) => {
  process.stderr.write(`render:local failed: ${e instanceof Error ? e.stack ?? e.message : String(e)}\n`);
  process.exit(1);
});
