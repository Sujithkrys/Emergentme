import { describe, expect, it } from "vitest";
import { FIXTURE_NAMES, FIXTURES, SCENE_TYPES, VideoSpecSchema, normalizeSpec, parseSpec, validateSpec } from "../src/index.js";
import { fx } from "./helpers.js";

describe("schema", () => {
  it.each(FIXTURE_NAMES)("accepts fixture %s", (name) => {
    const r = VideoSpecSchema.safeParse(FIXTURES[name]);
    expect(r.success, r.success ? "" : JSON.stringify(r.error.issues)).toBe(true);
  });

  it.each(FIXTURE_NAMES)("fixture %s validates with zero errors and zero warnings", (name) => {
    const v = validateSpec(FIXTURES[name]);
    expect(v.errors).toEqual([]);
    expect(v.warnings).toEqual([]);
    expect(v.ok).toBe(true);
  });

  it("fixtures use every scene type", () => {
    const used = new Set(Object.values(FIXTURES).flatMap((f) => f.scenes.map((s) => s.type)));
    expect([...used].sort()).toEqual([...SCENE_TYPES].sort());
  });

  it("fixtures cover every screen kind", () => {
    const kinds = new Set<string>();
    for (const f of Object.values(FIXTURES))
      for (const s of f.scenes) if (s.type === "ui-showcase" || s.type === "feature-demo") kinds.add(s.props.screen.kind);
    expect(kinds.size).toBe(6);
  });

  it("rejects unknown keys (strict objects)", () => {
    const spec = fx() as unknown as Record<string, any>;
    spec.brand.extra = 1;
    expect(parseSpec(spec).ok).toBe(false);
    const spec2 = fx() as unknown as Record<string, any>;
    spec2.scenes[0].props.extra = "x";
    expect(parseSpec(spec2).ok).toBe(false);
  });

  it("requires every property (null, not omitted) in strict parse", () => {
    const spec = fx() as unknown as Record<string, any>;
    delete spec.brand.tagline;
    const r = parseSpec(spec);
    expect(r.ok).toBe(false);
    expect(r.errors.join("\n")).toContain("brand.tagline");
  });

  it("rejects a wrong scene type / bad hex / bad beats", () => {
    const a = fx() as unknown as Record<string, any>;
    a.scenes[0].type = "intro";
    expect(parseSpec(a).ok).toBe(false);
    const b = fx() as unknown as Record<string, any>;
    b.brand.palette.accent = "green";
    expect(parseSpec(b).ok).toBe(false);
    const c = fx() as unknown as Record<string, any>;
    c.scenes[0].beats = 3;
    expect(parseSpec(c).ok).toBe(false);
  });

  it("normalize fills missing defaults and keeps present values", () => {
    const spec = fx() as unknown as Record<string, any>;
    delete spec.brand.tagline;
    delete spec.style.captions;
    delete spec.music.dropSceneId;
    delete spec.voiceover;
    delete spec.scenes[1].vo;
    delete spec.scenes[1].transition;
    delete spec.scenes[6].props.zoom;
    delete spec.scenes[6].props.screen.chart;
    delete spec.scenes[6].props.actions[0].text;
    spec.brand.url = null;
    const n = normalizeSpec(spec) as Record<string, any>;
    expect(n.brand.tagline).toBeNull();
    expect(n.brand.url).toBeNull();
    expect(n.style.captions).toBe(false);
    expect(n.music.dropSceneId).toBe("s3");
    expect(n.voiceover).toEqual({ mode: "none", audioUrl: null, provider: null, voice: null });
    expect(n.scenes[1].vo).toBeNull();
    expect(n.scenes[1].transition).toBe("cut");
    expect(n.scenes[6].props.zoom).toBeNull();
    expect(n.scenes[6].props.screen.chart).toBeNull();
    expect(n.scenes[6].props.actions[0].text).toBeNull();
    expect(VideoSpecSchema.safeParse(n).success).toBe(true);
    // input not mutated
    expect(spec.voiceover).toBeUndefined();
  });

  it("validateSpec returns ok:false with schema errors and the normalised input", () => {
    const v = validateSpec({ meta: { title: "x" } });
    expect(v.ok).toBe(false);
    expect(v.errors.length).toBeGreaterThan(0);
    expect((v.spec as any).version).toBe(1);
  });
});
