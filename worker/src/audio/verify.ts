/**
 * End-to-end verification of the sound engine on the spec fixtures:
 *
 *   npx tsx src/audio/verify.ts [--out out/audio-verify] [--fixture ledgerly]
 *
 * For each fixture: compose the soundtrack (with stems), then
 *   - ffmpeg ebur128: integrated loudness within -14 +/- 1 LUFS, true peak <= -1 dBTP
 *   - ffmpeg astats: no clipped samples, DC offset ~ 0
 *   - ffmpeg silencedetect: no silence gaps (the closing fade is allowed)
 *   - SFX alignment: the dry SFX bus of transient kinds, onset-detected, against the timeline event frames
 *     (within 1 video frame); swell kinds (whoosh, riser) rendered alone, envelope peak on the frame
 *   - music structure: the drop is louder than the bar before it, the ending decays
 *   - spectrogram PNGs (mix, music, sfx) for a visual check
 * Prints a JSON report and exits 1 if any check fails.
 */
import { mkdirSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { FIXTURE_NAMES, buildTimeline, getFixture, type EventKind } from "@mintframe/spec";
import { checkAlignment, detectOnsets, envelopePeak, rmsDb } from "./analysis.js";
import { ebur128, findFfmpeg, runFfmpeg } from "./ffmpeg.js";
import { composeSoundtrack } from "./index.js";
import { integratedLoudness } from "./mix.js";
import { renderMusic } from "./music.js";
import { readWav } from "./wav.js";
import { renderSfx } from "./sfx.js";
import { SAMPLES_PER_FRAME, SR } from "./synth.js";

const SWELLS: EventKind[] = ["whoosh", "riser"];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function astats(path: string): Promise<{ dc: number[]; peakDb: number; clipped: number; flatFactor: number }> {
  const r = await runFfmpeg(["-nostats", "-i", path, "-af", "astats=measure_overall=DC_offset+Peak_level+Flat_factor+Peak_count+Number_of_samples:measure_perchannel=DC_offset+Peak_level", "-f", "null", "-"]);
  const txt = r.stderr;
  const dc = [...txt.matchAll(/DC offset:\s+(-?[\d.e-]+)/g)].map((m) => Number.parseFloat(m[1]));
  const peaks = [...txt.matchAll(/Peak level dB:\s+(-?[\d.]+|-inf)/g)].map((m) => (m[1] === "-inf" ? -Infinity : Number.parseFloat(m[1])));
  const flat = [...txt.matchAll(/Flat factor:\s+(-?[\d.]+)/g)].map((m) => Number.parseFloat(m[1]));
  return { dc, peakDb: Math.max(...peaks), clipped: peaks.some((p) => p >= 0) ? 1 : 0, flatFactor: Math.max(0, ...flat) };
}

async function silences(path: string): Promise<{ start: number; end: number }[]> {
  const r = await runFfmpeg(["-nostats", "-i", path, "-af", "silencedetect=noise=-50dB:d=0.25", "-f", "null", "-"]);
  const starts = [...r.stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number.parseFloat(m[1]));
  const ends = [...r.stderr.matchAll(/silence_end: (-?[\d.]+)/g)].map((m) => Number.parseFloat(m[1]));
  return starts.map((s, i) => ({ start: s, end: ends[i] ?? Number.NaN }));
}

async function spectrogram(input: string, output: string, h = 520): Promise<void> {
  await runFfmpeg(["-y", "-i", input, "-lavfi", `showspectrumpic=s=1600x${h}:legend=1:scale=log:fscale=log:start=20:stop=16000:gain=2`, output]);
}

async function main(): Promise<void> {
  const base = process.env.INIT_CWD || process.cwd();
  const outArg = arg("out") ?? "out/audio-verify";
  const outRoot = isAbsolute(outArg) ? outArg : resolve(base, outArg);
  const only = arg("fixture");
  const names = only ? [only] : [...FIXTURE_NAMES];
  const ff = findFfmpeg();
  if (!ff) throw new Error("ffmpeg is required for verification");
  const report: Record<string, unknown> = {};
  let ok = true;

  for (const name of names) {
    const spec = getFixture(name);
    const tl = buildTimeline(spec);
    const dir = join(outRoot, name);
    mkdirSync(dir, { recursive: true });
    const t0 = performance.now();
    const cpu0 = process.cpuUsage();
    const res = await composeSoundtrack(spec, tl, { outDir: dir, stems: true });
    const wallMs = Math.round(performance.now() - t0);
    const cpuMs = Math.round(process.cpuUsage(cpu0).user / 1000);

    const loud = await ebur128(res.wavPath);
    const st = await astats(res.wavPath);
    const sil = await silences(res.wavPath);
    const durS = tl.totalFrames / 30;
    const outroStart = tl.scenes[tl.scenes.length - 1].from / 30;
    const badSilence = sil.filter((s) => !(s.start >= outroStart && (Number.isNaN(s.end) || s.end >= durS - 0.05)));

    // ---- SFX alignment
    const { plan, mix: music } = renderMusic(spec, tl);
    const ctx = { tonic: plan.tonic, mode: (plan.mood === "uplifting" ? "major" : "minor") as "major" | "minor" };
    const transientKinds = [...new Set(tl.events.map((e) => e.kind))].filter((k) => !SWELLS.includes(k));
    const dry = renderSfx(tl, plan.seed, ctx, { kinds: transientKinds, dry: true });
    const onsets = detectOnsets(dry.bus);
    const align = checkAlignment(onsets, tl.events, new Set(transientKinds), 1);
    const swellErrors: { kind: string; frame: number; errorMs: number }[] = [];
    tl.events.forEach((e) => {
      if (!SWELLS.includes(e.kind)) return;
      const one = renderSfx({ ...tl, events: [e] }, plan.seed, ctx, { dry: true });
      const s = e.frame * SAMPLES_PER_FRAME;
      const pk = envelopePeak(one.bus, s - SR * 2, s + SR);
      swellErrors.push({ kind: e.kind, frame: e.frame, errorMs: ((pk - s) / SR) * 1000 });
    });
    const swellMax = swellErrors.length ? Math.max(...swellErrors.map((e) => Math.abs(e.errorMs))) : 0;

    // ---- music structure
    const dropS = tl.scenes.find((s) => s.id === plan.dropSceneId)!.from / 30;
    const beatS = tl.framesPerBeat / 30;
    const buildS = plan.buildStartBeat * beatS;
    const preDrop = rmsDb(music, buildS, dropS - beatS / 2);
    const intro = buildS >= 1 ? rmsDb(music, 0, buildS) : null;
    const postDrop = rmsDb(music, dropS, dropS + 4 * beatS);
    const tailEarly = rmsDb(music, outroStart, outroStart + 0.5);
    const tailLate = rmsDb(music, durS - 0.5, durS);

    // ---- section dynamics on the final mix (gated loudness per scene, first 0.4 s skipped)
    const wav = readWav(res.wavPath).data;
    const sceneLufs = tl.scenes.map((sc) => {
      const a = Math.round((sc.from / 30 + 0.4) * SR);
      const b = (sc.from + sc.durationInFrames) * SAMPLES_PER_FRAME;
      return integratedLoudness({ L: wav.L.subarray(a, b), R: wav.R.subarray(a, b) });
    });
    const di = tl.scenes.findIndex((sc) => sc.id === plan.dropSceneId);
    const preDropMax = di > 0 ? Math.max(...sceneLufs.slice(0, di)) : -Infinity;
    const dropLift = sceneLufs[di]! - preDropMax;
    const breaks = tl.scenes
      .map((sc, i) => ({ sc, i }))
      .filter(({ sc, i }) => sc.type === "tagline" && i > di)
      .map(({ i }) => {
        const nb = [i - 1, i + 1].filter((j) => j > di && j < tl.scenes.length && tl.scenes[j]!.type !== "logo-outro");
        const around = nb.length ? Math.max(...nb.map((j) => sceneLufs[j]!)) : NaN;
        return { sceneId: tl.scenes[i]!.id, depthDb: around - sceneLufs[i]! };
      });
    const minLra = plan.mood === "minimal" ? 4 : 5;

    await spectrogram(res.wavPath, join(dir, "spectrogram-mix.png"));
    await spectrogram(res.stems!.music, join(dir, "spectrogram-music.png"), 420);
    await spectrogram(res.stems!.sfx, join(dir, "spectrogram-sfx.png"), 420);

    const checks = {
      loudness: Math.abs(loud.lufs - -14) <= 1,
      truePeak: loud.tp <= -1,
      noClipping: st.clipped === 0 && st.peakDb < 0,
      dcOffset: st.dc.every((d) => Math.abs(d) < 1e-3),
      noSilenceGaps: badSilence.length === 0,
      sfxTransientsWithinOneFrame: align.matched === align.clusters,
      sfxSwellPeaksWithinOneFrame: swellMax <= 1000 / 30,
      dropLouderThanBuild: postDrop - preDrop >= 1.5,
      // quiet intro sections sit ~5-8 dB under the groove (3 dB for the deliberately flat "minimal" mood)
      dropOverIntro: intro === null || postDrop - intro >= (plan.mood === "minimal" ? 3 : 5),
      endingDecays: tailEarly - tailLate >= 10,
      // the drop lands as a highlight, the tagline break breathes, the score is not a flat wall
      dropLiftOverPreDrop: dropLift >= 4,
      breakUnderGroove: breaks.every((b) => Number.isNaN(b.depthDb) || b.depthDb >= 4),
      loudnessRange: loud.lra >= minLra,
      under20s: cpuMs < 20000,
    };
    if (!Object.values(checks).every(Boolean)) ok = false;
    report[name] = {
      checks,
      files: { wav: res.wavPath, srt: res.srtPath, music: res.stems!.music, sfx: res.stems!.sfx, spectrograms: dir },
      loudness: { ebur128: loud, engine: res.loudnessLUFS, engineTruePeak: res.truePeakDb, normalization: res.normalization, internal: res.internal },
      astats: st,
      silences: sil,
      sfx: {
        transientClusters: align.clusters,
        matched: align.matched,
        maxAbsErrorMs: +align.maxAbsErrorMs.toFixed(2),
        meanAbsErrorMs: +align.meanAbsErrorMs.toFixed(2),
        unexpectedOnsets: align.unexpectedOnsets,
        misses: align.details.filter((d) => d.errorMs === null || Math.abs(d.errorMs) > 1000 / 30),
        swells: swellErrors.map((e) => ({ ...e, errorMs: +e.errorMs.toFixed(2) })),
      },
      music: {
        mood: plan.mood,
        bpm: plan.bpm,
        tonic: plan.tonic,
        dropAtSec: dropS,
        buildStartSec: (plan.buildStartBeat * beatS),
        endingAtSec: outroStart,
        introRmsDb: intro === null ? null : +intro.toFixed(1),
        buildRmsDb: +preDrop.toFixed(1),
        postDropRmsDb: +postDrop.toFixed(1),
        outroFirstHalfSecDb: +tailEarly.toFixed(1),
        lastHalfSecDb: +tailLate.toFixed(1),
        sceneLufs: Object.fromEntries(tl.scenes.map((sc, i) => [sc.id, +sceneLufs[i]!.toFixed(1)])),
        dropLiftDb: +dropLift.toFixed(1),
        breaks: breaks.map((b) => ({ ...b, depthDb: +b.depthDb.toFixed(1) })),
        lra: loud.lra,
      },
      timing: { wallMs, cpuMs, stages: res.timingsMs },
    };
  }
  console.log(JSON.stringify(report, null, 2));
  console.log(ok ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED");
  if (!ok) process.exit(1);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.stack ?? e.message : e);
  process.exit(1);
});
