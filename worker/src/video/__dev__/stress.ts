/**
 * A stress spec: every text field at (or near) its lint maximum, every screen kind, nav sidebars,
 * 8-item screens. Used only by the stills script to prove nothing overflows. Not a valid film
 * (too many scenes), but every scene renders.
 */
import { TEXT_LIMITS as L, getFixture, type Scene, type Screen, type VideoSpec } from "@mintframe/spec";

const WORDS =
  "reconcile quarterly regional payouts across eleven entities before the board review while finance leads approve every exception with full context and history attached".split(
    " ",
  );

/** A sentence of exactly n characters (words, then trimmed/padded on the last word). */
export function fill(n: number, offset = 0, capital = true): string {
  let s = "";
  let i = offset;
  while (s.length < n) {
    s += (s ? " " : "") + WORDS[i % WORDS.length];
    i++;
  }
  s = s.slice(0, n).trimEnd();
  while (s.length < n) s += "s";
  return capital ? s[0]!.toUpperCase() + s.slice(1) : s;
}

const S = L.screen;

function items(n: number, chat = false): Screen["items"] {
  const st: Screen["items"][number]["status"][] = ["good", "good", "warn", "accent", "neutral", "good", "good", "good"];
  return Array.from({ length: n }, (_, i) => ({
    id: `item-${i}`,
    label: fill(chat ? S.chatItemLabel : S.itemLabel, i),
    value: i === 4 ? null : i % 2 === 0 ? "$184,226,410.55" : fill(S.itemValue, i + 3),
    status: st[i % st.length]!,
  }));
}

function screen(kind: Screen["kind"], nav: boolean, n = 8): Screen {
  return {
    kind,
    appName: fill(S.appName, 2),
    title: fill(S.title, 5),
    nav: nav ? Array.from({ length: 6 }, (_, i) => fill(S.nav, i)) : null,
    items: items(n, kind === "chat"),
    chart: kind === "dashboard" || kind === "analytics" ? [12, 18, 17, 24, 29, 27, 35, 41, 38, 46, 44, 52] : null,
    primary: fill(S.primary, 1),
  };
}

export function stressSpec(): VideoSpec {
  const base = getFixture("ledgerly");
  const hookLine = (k: number) => {
    // 3 lines, 8 words total, each line close to 28 chars
    const lines = ["Reconciliation spreadsheets", "everywhere tonight", "Unbelievably exhausting"];
    return lines[k]!;
  };
  const scenes: Scene[] = [
    { id: "s1", type: "hook", beats: 6, transition: "cut", vo: fill(120, 3), props: { lines: [hookLine(0), hookLine(1), hookLine(2)], style: "words", stat: null } },
    {
      id: "s2",
      type: "hook",
      beats: 8,
      transition: "cut",
      vo: null,
      props: { lines: ["Every month-end close slips", "again"], style: "stat", stat: { value: "$4,812.5", label: fill(L.hook.statLabel, 4) } },
    },
    { id: "s3", type: "problem", beats: 8, transition: "cut", vo: fill(200, 1), props: { headline: fill(L.problem.headline, 0), pains: [0, 1, 2, 3].map((i) => fill(L.problem.pain, i * 2)) } },
    { id: "s4", type: "logo-reveal", beats: 8, transition: "zoom", vo: null, props: { tagline: fill(L["logo-reveal"].tagline, 6) } },
    { id: "s5", type: "prompt", beats: 10, transition: "cut", vo: null, props: { label: fill(L.prompt.label, 3), text: fill(L.prompt.text, 0), submit: fill(L.prompt.submit, 9) } },
    { id: "s6", type: "agent-working", beats: 10, transition: "cut", vo: null, props: { title: fill(L["agent-working"].title, 2), steps: [0, 1, 2, 3, 4].map((i) => fill(L["agent-working"].step, i * 3)) } },
    { id: "s7", type: "ui-showcase", beats: 8, transition: "cut", vo: null, props: { headline: fill(L["ui-showcase"].headline, 1), camera: "push", screen: screen("table", true) } },
    { id: "s8", type: "ui-showcase", beats: 8, transition: "cut", vo: null, props: { headline: fill(L["ui-showcase"].headline, 4), camera: "pan", screen: screen("chat", false, 4) } },
    {
      id: "s9",
      type: "feature-demo",
      beats: 12,
      transition: "cut",
      vo: null,
      props: {
        headline: fill(L["feature-demo"].headline, 2),
        screen: screen("dashboard", true),
        actions: [
          { kind: "type", target: "search", text: fill(L["feature-demo"].typeText, 1, false), beat: 2 },
          { kind: "click", target: "nav:2", text: null, beat: 5 },
          { kind: "highlight", target: "item:item-3", text: fill(L["feature-demo"].highlightText, 2), beat: 7 },
          { kind: "click", target: "primary", text: null, beat: 9 },
        ],
        zoom: "primary",
      },
    },
    {
      id: "s10",
      type: "feature-demo",
      beats: 10,
      transition: "cut",
      vo: null,
      props: {
        headline: fill(L["feature-demo"].headline, 6),
        screen: screen("kanban", false),
        actions: [
          { kind: "highlight", target: "item:item-0", text: fill(L["feature-demo"].highlightText, 5), beat: 3 },
          { kind: "click", target: "primary", text: null, beat: 6 },
        ],
        zoom: "item:item-0",
      },
    },
    { id: "s11", type: "ui-showcase", beats: 8, transition: "cut", vo: null, props: { headline: null, camera: "tilt", screen: screen("editor", false, 6) } },
    { id: "s12", type: "ui-showcase", beats: 8, transition: "cut", vo: null, props: { headline: fill(L["ui-showcase"].headline, 7), camera: "tilt", screen: screen("analytics", false) } },
    {
      id: "s13",
      type: "feature-grid",
      beats: 8,
      transition: "cut",
      vo: null,
      props: {
        headline: fill(L["feature-grid"].headline, 3),
        items: (["receipt", "refresh-cw", "shield-check", "languages"] as const).map((icon, i) => ({ icon, title: fill(L["feature-grid"].title, i), body: fill(L["feature-grid"].body, i + 2) })),
      },
    },
    { id: "s14", type: "stat", beats: 8, transition: "cut", vo: null, props: { value: 123456.78, decimals: 2, prefix: "$", suffix: null, label: fill(L.stat.label, 1) } },
    { id: "s15", type: "tagline", beats: 8, transition: "cut", vo: null, props: { text: fill(L.tagline.text, 0), emphasis: "regional payouts" } },
    { id: "s16", type: "cta", beats: 6, transition: "cut", vo: fill(60, 2), props: { headline: fill(L.cta.headline, 5), button: fill(L.cta.button, 1), url: "averyveryverylongdomainname.app" } },
    { id: "s17", type: "logo-outro", beats: 8, transition: "fade", vo: null, props: { url: "averyveryverylongdomainname.app" } },
  ];
  return {
    ...base,
    meta: { ...base.meta, title: "Stress test" },
    brand: { ...base.brand, name: fill(L.brand.name, 2), tagline: fill(L.brand.tagline, 1), url: "averyveryverylongdomainname.app" },
    style: { ...base.style, captions: true },
    voiceover: { ...base.voiceover, mode: "upload" },
    music: { ...base.music, dropSceneId: "s4" },
    scenes,
  };
}
