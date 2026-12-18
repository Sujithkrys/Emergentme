import { describe, expect, it } from "vitest";
import {
  FIXTURES,
  formatStat,
  framesPerBeatFor,
  scheduleScene,
  statValueAt,
  type Scene,
  type SceneSchedule,
} from "../src/index.js";
import { sceneOf } from "./helpers.js";

function nondecreasing(xs: number[]) {
  for (let i = 1; i < xs.length; i++) expect(xs[i]!, `index ${i} of ${JSON.stringify(xs)}`).toBeGreaterThanOrEqual(xs[i - 1]!);
}

/** Every frame list in a schedule, in the order it animates. */
function frameLists(s: SceneSchedule): number[][] {
  switch (s.type) {
    case "hook":
      return [s.words.map((w) => w.frame), s.lineFrames, s.stat ? [s.stat.valueFrame, s.stat.labelFrame] : []];
    case "problem":
      return [[s.headlineFrame, ...s.painFrames]];
    case "logo-reveal":
      return [[s.markFrame, s.nameFrame, ...s.letterFrames.slice(1), ...(s.taglineFrame !== null ? [s.taglineFrame] : [])]];
    case "prompt":
      return [[s.composerFrame, s.typeStart, ...s.charFrames, s.typeEnd, s.submitFrame, s.sentFrame]];
    case "agent-working":
      return [s.rowFrames, s.activeFrames, s.checkFrames, [s.checkFrames[s.checkFrames.length - 1]!, s.doneFrame], s.activeFrames.map((a, i) => s.checkFrames[i]! - a)];
    case "ui-showcase":
      return [s.screen.itemFrames, [s.camera.start, s.camera.end]];
    case "feature-demo":
      return [
        [s.cursorIn, ...s.actions.flatMap((a) => [a.moveStart, a.arrive, ...(a.press !== null ? [a.press, a.release!] : []), ...a.charFrames, a.end])],
        s.zoom ? [s.zoom.inStart, s.zoom.peak, s.zoom.outStart, s.zoom.outEnd] : [],
      ];
    case "feature-grid":
      return [s.cardFrames, s.iconFrames];
    case "stat":
      return [[s.countStart, s.countEnd]];
    case "tagline":
      return [[...s.words.map((w) => w.frame), ...(s.emphasisFrame !== null ? [s.emphasisFrame] : [])]];
    case "cta":
      return [[s.headlineFrame, s.buttonFrame, s.cursorIn, s.clickFrame, ...(s.urlFrame !== null ? [s.urlFrame] : [])]];
    case "logo-outro":
      return [[s.markFrame, s.nameFrame, ...(s.urlFrame !== null ? [s.urlFrame] : []), s.fadeOutStart]];
  }
}

const allScenes: { spec: string; scene: Scene; brand: string; bpm: number }[] = Object.entries(FIXTURES).flatMap(([name, f]) =>
  f.scenes.map((scene) => ({ spec: name, scene, brand: f.brand.name, bpm: f.music.bpm })),
);

describe("schedules", () => {
  it.each(allScenes.map((x) => [`${x.spec}/${x.scene.id} ${x.scene.type}`, x] as const))("%s is monotonic and in range", (_, x) => {
    for (const bpm of [90, x.bpm, 128]) {
      const fpb = framesPerBeatFor(bpm);
      const s = scheduleScene(x.scene, fpb, { brandName: x.brand });
      const d = x.scene.beats * fpb;
      expect(s.type).toBe(x.scene.type);
      expect(s.durationInFrames).toBe(d);
      expect(Number.isInteger(s.heroFrame)).toBe(true);
      expect(s.heroFrame).toBeGreaterThanOrEqual(0);
      expect(s.heroFrame).toBeLessThan(d);
      nondecreasing(s.events.map((e) => e.frame));
      for (const list of frameLists(s)) {
        nondecreasing(list);
        for (const f of list) expect(Number.isInteger(f)).toBe(true);
      }
      for (const e of s.events) {
        expect(e.frame).toBeGreaterThanOrEqual(0);
        if (bpm === x.bpm) expect(e.frame).toBeLessThan(d);
      }
      if (bpm === x.bpm) expect(s.lastFrame).toBeLessThan(d);
    }
  });

  it("is pure and deterministic", () => {
    const sc = sceneOf(FIXTURES.ledgerly, "prompt");
    expect(scheduleScene(sc, 15)).toEqual(scheduleScene(sc, 15));
  });

  it("prompt: one char frame per character, submit after typing, on a beat when it fits", () => {
    const sc = sceneOf(FIXTURES.ledgerly, "prompt");
    const s = scheduleScene(sc, 15);
    expect(s.charFrames.length).toBe(Array.from(sc.props.text).length);
    expect(s.submitFrame).toBeGreaterThan(s.typeEnd);
    expect(s.submitFrame % 15).toBe(0);
    expect(s.heroFrame).toBeGreaterThanOrEqual(s.typeEnd);
  });

  it("feature-demo: actions land on their beats; zoom peaks on the key action", () => {
    const sc = sceneOf(FIXTURES.ledgerly, "feature-demo");
    const s = scheduleScene(sc, 15);
    s.actions.forEach((a, i) => expect(a.arrive).toBe(sc.props.actions[i]!.beat * 15));
    const click = s.actions.find((a) => a.kind === "click")!;
    expect(click.press).toBe(click.arrive);
    expect(s.zoom?.peak).toBe(click.arrive);
    expect(s.events.some((e) => e.kind === "click" && e.frame === click.press)).toBe(true);
    const typed = scheduleScene(sceneOf(FIXTURES.pulseboard, "feature-demo"), 14).actions[0]!;
    expect(typed.charFrames.length).toBe("checkout drop".length);
  });

  it("agent-working: a check event per step, done after the last", () => {
    const sc = sceneOf(FIXTURES["nimbus-ai"], "agent-working");
    const s = scheduleScene(sc, 16);
    expect(s.events.filter((e) => e.kind === "check").map((e) => e.frame)).toEqual(s.checkFrames);
    expect(s.doneFrame).toBeGreaterThan(s.checkFrames[s.checkFrames.length - 1]!);
  });

  it("stat: counter starts at 0, ends at value, count-end on countEnd", () => {
    const sc = sceneOf(FIXTURES.pulseboard, "stat");
    const s = scheduleScene(sc, 14);
    expect(statValueAt(sc, 14, s.countStart)).toBe(0);
    expect(statValueAt(sc, 14, s.countEnd)).toBe(23.4);
    expect(scheduleScene(sc, 15).countEnd % 15).toBe(0); // lands on a beat at 120 bpm
    let prev = -1;
    for (let f = s.countStart; f <= s.countEnd; f++) {
      const v = statValueAt(sc, 14, f);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(s.events.find((e) => e.kind === "count-end")?.frame).toBe(s.countEnd);
    expect(s.events.filter((e) => e.kind === "count").length).toBeGreaterThan(3);
    expect(formatStat(23.4, sc.props)).toBe("+23.4%");
  });

  it("hook: words in reading order; tagline: emphasis flagged", () => {
    const h = scheduleScene(sceneOf(FIXTURES.ledgerly, "hook"), 15);
    expect(h.words.map((w) => w.text).join(" ")).toBe("The 3rd of the month. Books still open.");
    const t = scheduleScene(sceneOf(FIXTURES.ledgerly, "tagline"), 15);
    expect(t.words.filter((w) => w.emphasis).map((w) => w.text)).toEqual(["Monday."]);
    expect(t.emphasisFrame).not.toBeNull();
  });

  it("logo-reveal: letter per brand character; logo-outro emits outro at 0", () => {
    const r = scheduleScene(sceneOf(FIXTURES.ledgerly, "logo-reveal"), 15, { brandName: "Ledgerly" });
    expect(r.letterFrames.length).toBe(8);
    const o = scheduleScene(sceneOf(FIXTURES.ledgerly, "logo-outro"), 15);
    expect(o.events[0]).toMatchObject({ frame: 0, kind: "outro" });
  });
});
