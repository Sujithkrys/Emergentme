import { createHash } from "node:crypto";
import { EVENT_KINDS, buildTimeline, getFixture, type EventKind, type Timeline } from "@mintframe/spec";
import { describe, expect, it, vi } from "vitest";
import { checkAlignment, detectOnsets, envelopePeak, rmsDb } from "./analysis.js";
import { renderStems } from "./index.js";
import { integratedLoudness, limitTruePeak, truePeakDb } from "./mix.js";
import { planMusic } from "./music.js";
import { renderSfx } from "./sfx.js";
import { buildSrt, srtTime, wrapLine } from "./srt.js";
import { SAMPLES_PER_FRAME, SR, osc, rng, stereo, white, type Stereo } from "./synth.js";

const SLOW = 240_000;
// DSP in plain TypeScript: generous default for the small tests too (shared CI machines can be slow)
vi.setConfig({ testTimeout: 60_000 });
const digest = (st: Stereo): string =>
  createHash("sha256").update(Buffer.from(st.L.buffer)).update(Buffer.from(st.R.buffer)).digest("hex");

function oneEventTimeline(kind: EventKind, frame: number, strength = 0.7): Timeline {
  return { fps: 30, framesPerBeat: 15, totalFrames: 150, width: 1920, height: 1080, scenes: [], voSlots: [], events: [{ frame, kind, sceneId: "x", strength }] };
}

const CTX = { tonic: 9, mode: "minor" as const };
const SWELLS: EventKind[] = ["whoosh", "riser"];

describe("srt", () => {
  it("formats times and wraps lines", () => {
    expect(srtTime(0)).toBe("00:00:00,000");
    expect(srtTime(3723456)).toBe("01:02:03,456");
    expect(wrapLine("short line")).toEqual(["short line"]);
    for (const l of wrapLine("a fairly long voiceover line that needs to be wrapped onto two lines for reading")) expect(l.length).toBeLessThanOrEqual(42);
  });
  it("writes one cue per VO slot with slot timing", () => {
    const spec = getFixture("ledgerly");
    const tl = buildTimeline(spec);
    const srt = buildSrt(tl);
    const cues = srt.trim().split(/\n\n/);
    expect(cues.length).toBe(tl.voSlots.length);
    const first = tl.voSlots[0];
    expect(cues[0]).toContain(`${srtTime((first.from / 30) * 1000)} --> ${srtTime(((first.from + first.durationInFrames) / 30) * 1000)}`);
  });
});

describe("meters and limiter", () => {
  it("reads a -20 dBFS 1 kHz stereo sine as -20 LUFS", () => {
    const n = SR * 5;
    const a = Math.pow(10, -20 / 20);
    const st: Stereo = { L: osc("sine", n, 997, { gain: a }), R: osc("sine", n, 997, { gain: a }) };
    expect(integratedLoudness(st)).toBeCloseTo(-20, 1);
  });
  it("keeps the true peak under the ceiling", () => {
    const n = SR * 3;
    const r = rng(7);
    const st = stereo(n);
    white(n, r, st.L);
    white(n, r, st.R);
    osc("sine", n, 11000, { out: st.L, gain: 2 }); // inter-sample peaks
    limitTruePeak(st, -1.5);
    expect(truePeakDb(st)).toBeLessThanOrEqual(-1.45);
  });
});

describe("sfx voices", () => {
  for (const kind of EVENT_KINDS) {
    it(`${kind}: lands on the event frame`, () => {
      const frame = 60;
      const tl = oneEventTimeline(kind, frame);
      const { bus } = renderSfx(tl, 1, CTX, { dry: true });
      const s = frame * SAMPLES_PER_FRAME;
      let errSamples: number;
      if (SWELLS.includes(kind)) {
        errSamples = envelopePeak(bus, s - SR * 2, s + SR) - s;
      } else {
        const onsets = detectOnsets(bus);
        expect(onsets.length).toBeGreaterThan(0);
        errSamples = onsets.reduce((b, o) => (Math.abs(o - s) < Math.abs(b - s) ? o : b), onsets[0]) - s;
        // nothing audible before the event (transients are not pre-rolled)
        expect(rmsDb(bus, 0, (s - 480) / SR)).toBeLessThan(-90);
      }
      expect(Math.abs(errSamples)).toBeLessThanOrEqual(SAMPLES_PER_FRAME / 2);
    });
  }

  it("strength scales level and repeated events vary", () => {
    const quiet = renderSfx(oneEventTimeline("click", 30, 0.2), 1, CTX, { dry: true }).bus;
    const loud = renderSfx(oneEventTimeline("click", 30, 1), 1, CTX, { dry: true }).bus;
    expect(rmsDb(loud, 0.9, 1.1) - rmsDb(quiet, 0.9, 1.1)).toBeGreaterThan(4);
    const tl: Timeline = { ...oneEventTimeline("click", 30), events: [30, 60].map((frame) => ({ frame, kind: "click" as const, sceneId: "x", strength: 0.7 })) };
    const { bus } = renderSfx(tl, 1, CTX, { dry: true });
    const a = bus.L.slice(30 * 1600, 30 * 1600 + 2000);
    const b = bus.L.slice(60 * 1600, 60 * 1600 + 2000);
    expect(digest({ L: a, R: a })).not.toBe(digest({ L: b, R: b }));
  });
});

describe("soundtrack", () => {
  it(
    "is deterministic: identical buses on re-render, different for another brand",
    () => {
      const spec = getFixture("pulseboard");
      const tl = buildTimeline(spec);
      const a = renderStems(spec, tl);
      const b = renderStems(spec, tl);
      expect(digest(a.music)).toBe(digest(b.music));
      expect(digest(a.sfx)).toBe(digest(b.sfx));
      expect(a.music.L.length).toBe(tl.totalFrames * SAMPLES_PER_FRAME);
      const other = { ...spec, brand: { ...spec.brand, name: "Orbitly" } };
      const c = renderStems(other, buildTimeline(other));
      expect(digest(c.music)).not.toBe(digest(a.music));
    },
    SLOW,
  );

  it(
    "places every SFX transient within one video frame of its event",
    () => {
      const spec = getFixture("pulseboard");
      const tl = buildTimeline(spec);
      const plan = planMusic(spec, tl);
      const kinds = [...new Set(tl.events.map((e) => e.kind))].filter((k) => !SWELLS.includes(k));
      const { bus } = renderSfx(tl, plan.seed, CTX, { kinds, dry: true });
      const rep = checkAlignment(detectOnsets(bus), tl.events, new Set(kinds), 1);
      expect(rep.clusters).toBeGreaterThan(20);
      expect(rep.matched).toBe(rep.clusters);
      expect(rep.meanAbsErrorMs).toBeLessThan(5);
    },
    SLOW,
  );

  it(
    "drops on the drop scene's first frame and resolves on logo-outro",
    () => {
      for (const name of ["ledgerly", "pulseboard"] as const) {
        const spec = getFixture(name);
        const tl = buildTimeline(spec);
        const plan = planMusic(spec, tl);
        const drop = tl.scenes.find((s) => s.id === spec.music.dropSceneId)!;
        expect(plan.dropBeat * plan.beatSamples).toBe(drop.from * SAMPLES_PER_FRAME);
        const outro = tl.scenes[tl.scenes.length - 1];
        expect(outro.type).toBe("logo-outro");
        expect(plan.endingBeat * plan.beatSamples).toBe(outro.from * SAMPLES_PER_FRAME);
        expect(plan.beats[plan.endingBeat].phase).toBe("ending");
        expect(plan.beats[plan.endingBeat - 1].chord.root).toBe(7); // dominant before the tonic
        expect(plan.beats[plan.endingBeat].chord.root).toBe(0);
        expect(plan.beats[plan.dropBeat - 1].phase).toBe("gap");
      }
      const spec = getFixture("pulseboard");
      const tl = buildTimeline(spec);
      const { music, plan } = renderStems(spec, tl);
      const dropS = (plan.dropBeat * plan.beatSamples) / SR;
      const beat = plan.beatSamples / SR;
      // the half-beat gap is quieter than the drop that follows it
      expect(rmsDb(music, dropS, dropS + 2 * beat) - rmsDb(music, dropS - beat / 2 + 0.02, dropS - 0.01)).toBeGreaterThan(6);
      // the ending fades to (near) silence on the last frame
      const end = music.L.length / SR;
      expect(rmsDb(music, end - 0.05, end)).toBeLessThan(rmsDb(music, end - 3, end - 2) - 20);
    },
    SLOW,
  );
});
