import { describe, expect, it } from "vitest";
import { contrastRatio, lint, type VideoSpec } from "../src/index.js";
import { fx, sceneOf } from "./helpers.js";

function errorsOf(mut: (s: VideoSpec) => void, name = "ledgerly"): string[] {
  const s = fx(name);
  mut(s);
  return lint(s).errors;
}
function warningsOf(mut: (s: VideoSpec) => void, name = "ledgerly"): string[] {
  const s = fx(name);
  mut(s);
  return lint(s).warnings;
}
const has = (list: string[], re: RegExp) => expect(list.some((e) => re.test(e)), `expected ${re} in\n${list.join("\n")}`).toBe(true);

describe("contrast (WCAG)", () => {
  it("matches known values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });
});

describe("lint rules (each with a counter-example)", () => {
  it("media URLs must be uploaded files, never internal addresses", () => {
    const vo = (url: string) => errorsOf((s) => {
      s.voiceover = { ...s.voiceover, mode: "upload", audioUrl: url };
    });
    has(vo("http://169.254.169.254/latest/meta-data/x.m3u8"), /voiceover\.audioUrl: must be an https URL/);
    has(vo("https://169.254.169.254/x.wav"), /voiceover\.audioUrl: must not point at a private/);
    has(vo("https://10.1.2.3/x.wav"), /private or internal/);
    has(vo("https://db.internal/x.wav"), /private or internal/);
    has(errorsOf((s) => { s.brand.logoAssetUrl = "file:///etc/passwd"; }), /brand\.logoAssetUrl: must be an https URL/);
    const ok = vo("http://127.0.0.1:54321/storage/v1/object/public/media/p/vo.wav");
    expect(ok.filter((e) => /audioUrl|logoAssetUrl/.test(e))).toEqual([]);
    const ok2 = vo("https://abc.supabase.co/storage/v1/object/public/media/p/vo.wav");
    expect(ok2.filter((e) => /audioUrl|logoAssetUrl/.test(e))).toEqual([]);
  });
  it("scene count 6-14", () => {
    has(errorsOf((s) => (s.scenes = [s.scenes[0]!, s.scenes[2]!, s.scenes[10]!])), /need 6-14/);
    has(errorsOf((s) => { while (s.scenes.length < 15) s.scenes.splice(1, 0, { ...structuredClone(s.scenes[7]!), id: `x${s.scenes.length}` }); }), /need 6-14/);
  });

  it("total length 20-60 s", () => {
    has(errorsOf((s) => s.scenes.forEach((sc) => (sc.beats = 16))), /total length/);
    has(errorsOf((s) => { s.scenes = s.scenes.slice(0, 6); s.scenes.forEach((sc) => (sc.beats = 6)); s.music.bpm = 128; }), /total length/);
  });

  it("first scene is hook, last is logo-outro", () => {
    has(errorsOf((s) => { const [a, b] = [s.scenes[0]!, s.scenes[1]!]; s.scenes[0] = b; s.scenes[1] = a; }), /first scene must be "hook"/);
    has(errorsOf((s) => { s.scenes.pop(); }), /last scene must be "logo-outro"/);
  });

  it("at most one logo-reveal and one logo-outro", () => {
    has(errorsOf((s) => s.scenes.splice(4, 0, { ...structuredClone(s.scenes[2]!), id: "s3b" })), /"logo-reveal" scenes, at most 1/);
    has(errorsOf((s) => s.scenes.splice(5, 0, { ...structuredClone(s.scenes[10]!), id: "s11b" })), /"logo-outro" scenes, at most 1/);
  });

  it("no two adjacent scenes share a type", () => {
    has(errorsOf((s) => s.scenes.splice(6, 0, { ...structuredClone(s.scenes[5]!), id: "s6b" })), /no two adjacent scenes share a type/);
  });

  it("ids unique and slug-shaped", () => {
    has(errorsOf((s) => (s.scenes[1]!.id = "s1")), /duplicate id/);
    has(errorsOf((s) => (s.scenes[1]!.id = "Scene 2")), /lowercase slug/);
  });

  it("beats within the type range", () => {
    has(errorsOf((s) => (sceneOf(s, "problem").beats = 4)), /"problem" needs 6-12/);
  });

  it("shots at least 2.5 s at the bpm", () => {
    has(errorsOf((s) => (sceneOf(s, "logo-outro").beats = 4)), /shots must be >= 2.5 s/);
  });

  it("vo fits its slot", () => {
    has(errorsOf((s) => (s.scenes[0]!.vo = "Every single month the close still takes nine long painful days for the team.")), /\.vo: \d+ words needs/);
  });

  it("text limits per field", () => {
    has(errorsOf((s) => (sceneOf(s, "hook").props.lines[0] = "This line is much too long for a hook block")), /lines\[0\]: \d+ characters, max 28/);
    has(errorsOf((s) => (sceneOf(s, "feature-grid").props.items[0]!.body = "x".repeat(65))), /items\[0\]\.body: 65 characters, max 64/);
    has(errorsOf((s) => (sceneOf(s, "cta").props.button = "A button label that is far too long"), "nimbus-ai"), /button: \d+ characters, max 20/);
    has(errorsOf((s) => (sceneOf(s, "ui-showcase").props.screen.items[0]!.value = "$1,234,567,890.00 USD")), /value: \d+ characters, max 16/);
    has(errorsOf((s) => (s.brand.name = "  ")), /brand.name: must not be blank/);
  });

  it("hook stat consistency and word count", () => {
    has(errorsOf((s) => (sceneOf(s, "hook").props.style = "stat")), /stat: required when style is "stat"/);
    has(errorsOf((s) => (sceneOf(s, "hook").props.stat = { value: "9", label: "days" })), /must be null when style is "words"/);
    has(errorsOf((s) => (sceneOf(s, "hook").props.lines = ["one two three four five", "six seven eight nine"])), /words, max 8/);
  });

  it("action anchors exist; beats strictly increase and stay inside the scene", () => {
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.actions[0]!.target = "item:nope")), /anchor "item:nope" does not exist/);
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.actions[0]!.target = "nav:9")), /anchor "nav:9" does not exist/);
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.actions[1]!.beat = 3)), /beats must strictly increase/);
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.actions[2]!.beat = 10)), /must be 1-9/);
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.zoom = "search2")), /zoom: anchor "search2" does not exist/);
    has(errorsOf((s) => { const a = sceneOf(s, "feature-demo").props.actions[0]!; a.kind = "type"; a.text = null; }), /required for a "type" action/);
  });

  it("primary anchor needs a primary button", () => {
    has(errorsOf((s) => (sceneOf(s, "feature-demo").props.screen.primary = null)), /anchor "primary" does not exist/);
  });

  it("screen item ids unique; analytics needs a chart", () => {
    has(errorsOf((s) => (sceneOf(s, "ui-showcase").props.screen.items[1]!.id = "payouts")), /duplicate item id/);
    // editor screens have no search field
    has(errorsOf((s) => { const d = sceneOf(s, "feature-demo"); d.props.screen.kind = "editor"; d.props.actions[0] = { kind: "click", target: "search", text: null, beat: 3 }; }), /anchor "search" does not exist/);
    has(errorsOf((s) => (sceneOf(s, "ui-showcase").props.screen.chart = null), "pulseboard"), /analytics" screen needs/);
  });

  it("tagline emphasis appears in text", () => {
    has(errorsOf((s) => (sceneOf(s, "tagline").props.emphasis = "Friday")), /must be a word or phrase that appears in text/);
  });

  it("dropSceneId refers to a scene", () => {
    has(errorsOf((s) => (s.music.dropSceneId = "s42")), /"s42" is not a scene id/);
  });

  it("palette contrast", () => {
    has(errorsOf((s) => (s.brand.palette.ink = "#444448")), /ink .* contrast .* need >= 7:1/);
    has(errorsOf((s) => (s.brand.palette.accent = "#1A1A40")), /accent .* contrast .* need >= 3:1/);
  });

  it("content must fit the beats (schedule-based)", () => {
    has(errorsOf((s) => { const p = sceneOf(s, "prompt"); p.props.text = "Close November, categorise every transaction, chase every missing receipt and reconcile all feeds before Monday."; p.beats = 6; p.vo = null; }), /too long to type|content needs/);
    has(errorsOf((s) => { const a = sceneOf(s, "agent-working"); a.beats = 6; a.props.steps.push("Posting journal entries"); a.vo = null; }), /content needs \d+ beats/);
  });

  it("voiceover mode consistency", () => {
    has(errorsOf((s) => (s.voiceover.mode = "upload")), /audioUrl: required/);
    has(errorsOf((s) => { s.voiceover = { mode: "tts", audioUrl: null, provider: null, voice: null }; }), /provider and voice are required/);
  });

  it("warning: bars (beats before the drop and the total are multiples of 4)", () => {
    has(warningsOf((s) => (s.scenes[0]!.beats = 7)), /before the drop add up to 13 beats/);
    has(warningsOf((s) => (s.scenes[8]!.beats = 7)), /total 81 beats/);
  });

  it("warning: at most 2 non-cut transitions, never two in a row", () => {
    has(warningsOf((s) => { s.scenes[4]!.transition = "whip"; s.scenes[6]!.transition = "blur"; }), /4 non-cut transitions/);
    has(warningsOf((s) => { s.scenes[2]!.transition = "cut"; s.scenes[9]!.transition = "rise"; }), /never two non-cut transitions in a row/);
  });

  it("warning: captions follow the voiceover mode", () => {
    has(warningsOf((s) => (s.style.captions = true)), /captions: true with voiceover mode "none"/);
    has(warningsOf((s) => { s.voiceover = { mode: "upload", audioUrl: "https://x/vo.wav", provider: null, voice: null }; }), /captions: false with voiceover mode "upload"/);
  });

  it("warning: urls identical or all null", () => {
    has(warningsOf((s) => (sceneOf(s, "cta").props.url = "ledgerly.com")), /use the identical string everywhere/);
    has(warningsOf((s) => (s.brand.url = null)), /use the identical string everywhere/);
  });

  it("warning: action spacing and tail", () => {
    has(warningsOf((s) => (sceneOf(s, "feature-demo").props.actions[1]!.beat = 4)), /only 1 beat after the previous action/);
    has(warningsOf((s) => (sceneOf(s, "feature-demo").props.actions[2]!.beat = 8)), /put it by beat 7/);
  });

  it("warnings: one accent colour, neutral surfaces, drop placement, icons, muted contrast", () => {
    has(warningsOf((s) => (s.brand.palette.accent2 = "#FF3B6B")), /one accent colour/);
    has(warningsOf((s) => (s.brand.palette.surface = "#2050E0")), /strong colour/);
    has(warningsOf((s) => (s.music.dropSceneId = "s1")), /no room for a riser/);
    has(warningsOf((s) => (sceneOf(s, "feature-grid").props.items[1]!.icon = "receipt")), /repeated icon/);
    has(warningsOf((s) => (sceneOf(s, "feature-demo").props.actions[0]!.text = "hello")), /ignored for a "move" action/);
    has(warningsOf((s) => (s.brand.palette.muted = "#5A5A60")), /muted .* on bg .* contrast/);
    has(warningsOf((s) => (s.brand.palette.surface = "#3A3A40")), /muted .* on surface .* contrast/);
  });
});
