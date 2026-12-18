import { describe, expect, it } from "vitest";
import { FIXTURE_NAMES, FIXTURES, buildTimeline, frameSize, framesPerBeatFor, scheduleScene, estimateVoSeconds, voFits } from "../src/index.js";

describe("timeline", () => {
  it("fixtures: drop on a bar, whole bars in total, ends on logo-outro", () => {
    for (const spec of Object.values(FIXTURES)) {
      const idx = spec.scenes.findIndex((s) => s.id === spec.music.dropSceneId);
      expect(spec.scenes.slice(0, idx).reduce((a, s) => a + s.beats, 0) % 4).toBe(0);
      expect(spec.scenes.reduce((a, s) => a + s.beats, 0) % 4).toBe(0);
      expect(spec.scenes[spec.scenes.length - 1]!.type).toBe("logo-outro");
    }
  });

  it("framesPerBeat = round(30*60/bpm)", () => {
    expect(framesPerBeatFor(120)).toBe(15);
    expect(framesPerBeatFor(112)).toBe(16);
    expect(framesPerBeatFor(128)).toBe(14);
    expect(framesPerBeatFor(90)).toBe(20);
  });

  it("frame sizes per aspect and resolution", () => {
    expect(frameSize("16:9", "1080p")).toEqual({ width: 1920, height: 1080 });
    expect(frameSize("9:16", "1080p")).toEqual({ width: 1080, height: 1920 });
    expect(frameSize("1:1", "720p")).toEqual({ width: 720, height: 720 });
    expect(frameSize("9:16", "720p")).toEqual({ width: 720, height: 1280 });
  });

  it.each(FIXTURE_NAMES)("%s: totals, back-to-back scenes, sorted events", (name) => {
    const spec = FIXTURES[name];
    const t = buildTimeline(spec);
    const fpb = framesPerBeatFor(spec.music.bpm);
    expect(t.fps).toBe(30);
    expect(t.framesPerBeat).toBe(fpb);
    expect(t.totalFrames).toBe(spec.scenes.reduce((a, s) => a + s.beats * fpb, 0));
    let from = 0;
    t.scenes.forEach((s, i) => {
      expect(s.from).toBe(from);
      expect(s.from % fpb).toBe(0); // every cut on a beat
      expect(s.durationInFrames).toBe(spec.scenes[i]!.beats * fpb);
      expect(s.heroFrame).toBeGreaterThanOrEqual(0);
      expect(s.heroFrame).toBeLessThan(s.durationInFrames);
      expect(s.summary.length).toBeGreaterThan(10);
      from += s.durationInFrames;
    });
    for (let i = 1; i < t.events.length; i++) expect(t.events[i]!.frame).toBeGreaterThanOrEqual(t.events[i - 1]!.frame);
    for (const e of t.events) {
      expect(e.frame).toBeGreaterThanOrEqual(0);
      expect(e.frame).toBeLessThan(t.totalFrames);
      expect(e.strength).toBeGreaterThanOrEqual(0);
      expect(e.strength).toBeLessThanOrEqual(1);
    }
    expect(t.width).toBe(frameSize(spec.meta.aspect, spec.meta.resolution).width);
  });

  it.each(FIXTURE_NAMES)("%s: scene events are exactly the schedule events, offset", (name) => {
    const spec = FIXTURES[name];
    const t = buildTimeline(spec);
    const boundary = new Set(["cut", "riser", "drop"]);
    t.scenes.forEach((sc, i) => {
      const sched = scheduleScene(spec.scenes[i]!, t.framesPerBeat, { brandName: spec.brand.name });
      const fromTimeline = t.events
        .filter((e) => e.sceneId === sc.id)
        .filter((e) => !boundary.has(e.kind) && !(e.kind === "whoosh" && e.frame === sc.from && !sched.events.some((x) => x.kind === "whoosh" && x.frame === 0)))
        .map((e) => `${e.frame - sc.from}:${e.kind}:${e.strength}`)
        .sort();
      const expected = sched.events.map((e) => `${e.frame}:${e.kind}:${e.strength}`).sort();
      expect(fromTimeline).toEqual(expected);
    });
  });

  it("drop scene gets riser + drop on its first frame; cuts on every scene after the first", () => {
    const spec = FIXTURES.ledgerly;
    const t = buildTimeline(spec);
    const drop = t.scenes.find((s) => s.id === spec.music.dropSceneId)!;
    expect(t.events.some((e) => e.kind === "drop" && e.frame === drop.from)).toBe(true);
    expect(t.events.some((e) => e.kind === "riser" && e.frame === drop.from)).toBe(true);
    expect(t.events.filter((e) => e.kind === "cut").length).toBe(spec.scenes.length - 1);
    expect(t.events.some((e) => e.kind === "outro")).toBe(true);
  });

  it("vo slots match the fit rule", () => {
    for (const spec of Object.values(FIXTURES)) {
      const t = buildTimeline(spec);
      expect(t.voSlots.length).toBe(spec.scenes.filter((s) => s.vo).length);
      for (const slot of t.voSlots) {
        const sc = t.scenes.find((s) => s.id === slot.sceneId)!;
        expect(slot.from).toBeGreaterThanOrEqual(sc.from);
        expect(slot.from + slot.durationInFrames).toBeLessThanOrEqual(sc.from + sc.durationInFrames);
        expect(slot.estSeconds).toBe(estimateVoSeconds(slot.text));
        expect(slot.estSeconds).toBeLessThanOrEqual(slot.durationInFrames / 30 + 0.01);
        expect(voFits(slot.text, sc.durationInFrames)).toBe(true);
      }
    }
  });
});
