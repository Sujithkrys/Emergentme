/**
 * The scene catalog: a description of every scene type, preset and rule, written for the LLM director.
 * `npm run build` writes it to generated/catalog.json; the backend pastes it into the system prompt.
 */
import { ICONS } from "./icons.js";
import {
  ACCENT2_MAX_HUE_DELTA,
  ACTION_MIN_GAP_BEATS,
  ACTION_TAIL_BEATS,
  BEATS_PER_BAR,
  BEAT_RANGES,
  CONTRAST,
  MAX_NON_CUT_TRANSITIONS,
  MIN_SHOT_SECONDS,
  SCENE_COUNT,
  TEXT_LIMITS,
  TOTAL_SECONDS,
} from "./lint.js";
import { PRESETS } from "./presets.js";
import { FPS, MIN_HOLD } from "./schedules.js";
import {
  BACKGROUNDS,
  CAMERAS,
  FONT_FAMILIES,
  MOODS,
  PRESET_NAMES,
  SCENE_TYPES,
  SCREEN_KINDS,
  SEARCH_KINDS,
  TRANSITIONS,
  type SceneType,
} from "./spec.js";
import { VO_TAIL_SECONDS, VO_WORDS_PER_SECOND, framesPerBeatFor } from "./timeline.js";

interface PropDoc {
  meaning: string;
  limit?: string;
}

interface SceneDoc {
  type: SceneType;
  purpose: string;
  shows: string;
  props: Record<string, PropDoc>;
  beats: { min: number; max: number; typical: number };
  tips: string[];
}

const L = TEXT_LIMITS;
const chars = (n: number) => `max ${n} characters`;

const SCENES: SceneDoc[] = [
  {
    type: "hook",
    purpose: "Stop the scroll in the first seconds with one sharp statement or one striking number.",
    shows: "Words rise out of a mask one by one (style words), or a big figure slams in with a label, then the lines follow (style stat).",
    props: {
      lines: { meaning: "1-3 short lines, revealed word by word.", limit: `${chars(L.hook.line)} per line, max ${L.hook.totalWords} words in total` },
      style: { meaning: "\"words\" for a statement, \"stat\" for a number-led open." },
      stat: { meaning: "{ value, label } when style is \"stat\", else null.", limit: `value ${chars(L.hook.statValue)} (e.g. \"31%\", \"9 days\"), label ${chars(L.hook.statLabel)}` },
    },
    beats: { ...BEAT_RANGES.hook, typical: 6 },
    tips: [
      "Lead with tension the product resolves: a cost, a delay, a contradiction.",
      "Break lines where you would pause when speaking. Short last line lands hardest.",
      "Never open with the brand name; the reveal comes later.",
      "Style stat only for a number the user gave you.",
    ],
  },
  {
    type: "problem",
    purpose: "Make the pain concrete before the reveal.",
    shows: "A headline over 2-4 stacked cards or notifications that land one per beat and jitter with stress.",
    props: {
      headline: { meaning: "One line naming the problem.", limit: chars(L.problem.headline) },
      pains: { meaning: "2-4 specific pain points, written like real notifications or task cards.", limit: `${chars(L.problem.pain)} each` },
    },
    beats: { ...BEAT_RANGES.problem, typical: 6 },
    tips: ["Specific beats generic: \"412 transactions waiting\" not \"too much work\".", "Three pains is the sweet spot.", "Optional; social shorts skip it."],
  },
  {
    type: "logo-reveal",
    purpose: "Reveal the brand. Usually the music drop (set music.dropSceneId to this scene).",
    shows: "Brand mark lands on the first frame, the name types in letter by letter, the tagline follows.",
    props: { tagline: { meaning: "Short brand line or null.", limit: chars(L["logo-reveal"].tagline) } },
    beats: { ...BEAT_RANGES["logo-reveal"], typical: 6 },
    tips: ["Place it after the hook/problem; the beats before it add up to a multiple of 4 so the drop lands on a bar.", "At most one per film; logo-outro is the bookend.", "tagline is null or a 2-4 word category line."],
  },
  {
    type: "prompt",
    purpose: "Show how simple it is to ask the product for something.",
    shows: "A composer box; the prompt is typed in with a human rhythm, then the submit button is pressed on a beat.",
    props: {
      label: { meaning: "Small label above the composer, e.g. \"Ask Ledgerly\", or null.", limit: chars(L.prompt.label) },
      text: { meaning: "The request, in the user's voice.", limit: `${chars(L.prompt.text)}; about 1 beat per 8 characters reads well` },
      submit: { meaning: "Button label, e.g. \"Run\", \"Ask\", \"Generate\".", limit: chars(L.prompt.submit) },
    },
    beats: { ...BEAT_RANGES.prompt, typical: 8 },
    tips: ["Write a realistic, specific request (40-70 characters is ideal).", "Follow it with agent-working or a ui-showcase of the result."],
  },
  {
    type: "agent-working",
    purpose: "Show the AI doing real work, step by step.",
    shows: "A panel with a title and 3-5 steps; each step spins, then checks, in order; a Done badge lands after the last.",
    props: {
      title: { meaning: "What the agent is doing, e.g. \"Closing November\".", limit: chars(L["agent-working"].title) },
      steps: { meaning: "3-5 concrete steps with numbers where possible.", limit: `${chars(L["agent-working"].step)} each` },
    },
    beats: { ...BEAT_RANGES["agent-working"], typical: 8 },
    tips: ["Use 8 beats for 4 steps; add 1-2 beats for a fifth step.", "Steps read as progress: verb + object + number."],
  },
  {
    type: "ui-showcase",
    purpose: "Show the product UI as a designed hero piece, in depth, with a camera move.",
    shows: "A realistic app window (one of the screen kinds) rises in; rows/cards/messages stagger in and charts draw while the camera pushes, pans or tilts.",
    props: {
      headline: { meaning: "Optional line above the screen, or null.", limit: chars(L["ui-showcase"].headline) },
      screen: { meaning: "The Screen to render (see screen)." },
      camera: { meaning: `${CAMERAS.join(" | ")}: push = slow dolly in, pan = sideways drift, tilt = 3D tilt settling flat.` },
    },
    beats: { ...BEAT_RANGES["ui-showcase"], typical: 6 },
    tips: ["Fill the screen with believable data: real-looking names, amounts, times.", "One idea per screen; 4-5 items reads better than 8."],
  },
  {
    type: "feature-demo",
    purpose: "Demonstrate one key feature with a cursor driving the UI.",
    shows: "Headline, then a screen; a cursor moves, clicks, types and highlights on the given beats, with a zoom-punch on the key action.",
    props: {
      headline: { meaning: "The feature benefit in one line.", limit: chars(L["feature-demo"].headline) },
      screen: { meaning: "The Screen the cursor drives." },
      actions: {
        meaning: `1-4 actions: { kind: move|click|type|highlight, target: anchor, text, beat }. First at beat 1 or later (2+ reads better), at least ${ACTION_MIN_GAP_BEATS} beats apart, the last by beats - ${ACTION_TAIL_BEATS}.`,
        limit: `type text ${chars(L["feature-demo"].typeText)}, highlight label ${chars(L["feature-demo"].highlightText)}, text null for move/click`,
      },
      zoom: { meaning: "Anchor to zoom-punch into (should be the target of an action), or null." },
    },
    beats: { ...BEAT_RANGES["feature-demo"], typical: 10 },
    tips: [
      `Space actions at least ${ACTION_MIN_GAP_BEATS} beats apart; the first one on beat 2 or later; the last by beats - ${ACTION_TAIL_BEATS}.`,
      "End on the payoff action (usually a click on primary) and zoom into it.",
      "Every target must be an anchor of the screen: primary, search (not on editor screens), nav:<i>, item:<id>.",
      "Leave nav null unless an action clicks a nav item.",
    ],
  },
  {
    type: "feature-grid",
    purpose: "Summarise 3-4 supporting features quickly.",
    shows: "3-4 cards with an icon, title and body, staggering in on half-beats.",
    props: {
      headline: { meaning: "Optional line above the cards, or null.", limit: chars(L["feature-grid"].headline) },
      items: {
        meaning: "3-4 { icon, title, body }. icon is one of the icon names.",
        limit: `title ${chars(L["feature-grid"].title)}, body ${chars(L["feature-grid"].body)}`,
      },
    },
    beats: { ...BEAT_RANGES["feature-grid"], typical: 6 },
    tips: ["Give every card a different icon.", "Bodies are one sentence; parallel structure across cards."],
  },
  {
    type: "stat",
    purpose: "Prove the value with one number.",
    shows: "A counter rolls up from 0 to the value (easing out, ticking), then holds with its label.",
    props: {
      value: { meaning: "The final number." },
      decimals: { meaning: "0-2 decimal places." },
      prefix: { meaning: "e.g. \"$\", \"+\", or null.", limit: chars(L.stat.prefix) },
      suffix: { meaning: "e.g. \"%\", \"x\", \"k\", \" hrs\", or null.", limit: chars(L.stat.suffix) },
      label: { meaning: "What the number means.", limit: chars(L.stat.label) },
    },
    beats: { ...BEAT_RANGES.stat, typical: 6 },
    tips: [`The formatted figure (prefix + number + suffix) must be ${chars(L.stat.formatted)}; use k/M suffixes for big numbers.`, "Only for a number the user gave you, or a scenario number inside the story; never an invented claim."],
  },
  {
    type: "tagline",
    purpose: "The emotional payoff line, near the end.",
    shows: "Big display type revealed word by word; the emphasis word turns accent colour with a hit.",
    props: {
      text: { meaning: "The payoff line.", limit: chars(L.tagline.text) },
      emphasis: { meaning: "A word or short phrase from text to set in the accent colour, or null.", limit: chars(L.tagline.emphasis) },
    },
    beats: { ...BEAT_RANGES.tagline, typical: 6 },
    tips: ["Short and rhythmic; two clauses work well (\"Stop guessing. Start shipping.\")."],
  },
  {
    type: "cta",
    purpose: "Tell the viewer what to do next. Sits just before logo-outro in a launch film.",
    shows: "Headline, a button that pops in and is pressed by a cursor on a beat, the URL below.",
    props: {
      headline: { meaning: "The invitation.", limit: chars(L.cta.headline) },
      button: { meaning: "Button label.", limit: chars(L.cta.button) },
      url: { meaning: "Display URL or null.", limit: chars(L.cta.url) },
    },
    beats: { ...BEAT_RANGES.cta, typical: 6 },
    tips: ["Lead with the benefit or the low effort (\"Start free in two minutes\").", "url is the same string as brand.url and logo-outro.url, or null in all three."],
  },
  {
    type: "logo-outro",
    purpose: "Closing brand lockup; the music resolves here. Always the last scene.",
    shows: "Mark and name settle into a lockup with the URL, then fade to black.",
    props: { url: { meaning: "Display URL or null.", limit: chars(L["logo-outro"].url) } },
    beats: { ...BEAT_RANGES["logo-outro"], typical: 6 },
    tips: ["Every film ends on it; use fade into it.", "url matches brand.url, or null."],
  },
];

function bpmTable() {
  return [90, 100, 112, 120, 128].map((bpm) => {
    const fpb = framesPerBeatFor(bpm);
    return {
      bpm,
      framesPerBeat: fpb,
      secondsPerBeat: Math.round((fpb / FPS) * 1000) / 1000,
      minBeatsForShot: Math.ceil((MIN_SHOT_SECONDS * FPS) / fpb),
      maxVoWordsAt6Beats: Math.floor(((6 * fpb) / FPS - VO_TAIL_SECONDS) * VO_WORDS_PER_SECOND + 1e-9),
    };
  });
}

export function buildCatalog() {
  return {
    about:
      "Mintframe renders a VideoSpec with tested scene blocks. You write the plan (the VideoSpec), never video code. Every property is required; use null for absent values. Visual quality comes from specific, believable copy and data, calm readable shots and one accent colour.",
    timing: {
      fps: FPS,
      framesPerBeat: "round(30 * 60 / bpm)",
      sceneFrames: "beats * framesPerBeat; scenes play back to back and every cut lands on a beat",
      transitions: "A transition is the incoming scene's entry effect over its first ~10 frames.",
      voiceover: `A vo line must fit its scene: words / ${VO_WORDS_PER_SECOND} <= scene seconds - ${VO_TAIL_SECONDS}.`,
      hold: `Every scene must finish its animation and then hold fully composed for at least ${MIN_HOLD} frames; if content is long, add beats.`,
      bpmTable: bpmTable(),
    },
    sceneTypes: SCENES,
    screen: {
      shape: "{ kind, appName, title, nav: string[] | null, items: { id, label, value, status }[], chart: number[] | null, primary: string | null }",
      kinds: {
        dashboard: "KPI cards (items) and an optional chart.",
        table: "Rows: label on the left, value on the right, status as a chip.",
        chat: "Messages: label is the message, value is the speaker and time.",
        editor: "A document: items are blocks or lines; value is an optional side note.",
        kanban: "Cards: label is the task, value is the owner and due date; status colours the card.",
        analytics: "A chart (required) plus metric rows.",
      },
      kindList: SCREEN_KINDS,
      statuses: { neutral: "plain", good: "green / done", warn: "amber / needs attention", accent: "brand accent / the thing to look at" },
      limits: {
        appName: chars(L.screen.appName),
        title: chars(L.screen.title),
        nav: `max 6 items, ${chars(L.screen.nav)} each`,
        items: `2-8; id is a lowercase slug (${chars(L.screen.itemId)}), label ${chars(L.screen.itemLabel)} (chat: ${chars(L.screen.chatItemLabel)}), value ${chars(L.screen.itemValue)}`,
        chart: "4-12 numbers, required for analytics, optional for dashboard",
        primary: chars(L.screen.primary),
      },
      anchors: {
        primary: "the primary button (only when primary is not null)",
        search: `the search / input field; only on ${SEARCH_KINDS.join(", ")} screens (not editor)`,
        "nav:<i>": "the i-th nav item, 0-based (only when nav is not null)",
        "item:<id>": "an item by its id",
      },
    },
    action: {
      shape: "{ kind: move | click | type | highlight, target: anchor, text: string | null, beat: integer }",
      kinds: {
        move: "cursor glides to the target and arrives on the beat",
        click: "cursor arrives and presses on the beat",
        type: "cursor clicks into the target on the beat, then types text",
        highlight: "a ring and optional callout label (text) appear on the target on the beat",
      },
    },
    presets: PRESET_NAMES.map((name) => {
      const p = PRESETS[name];
      return {
        name,
        description: p.description,
        palette: p.palette,
        fontDisplay: p.fontDisplay,
        fontText: p.fontText,
        background: p.background,
        motion: p.motion,
        grain: p.grain,
        mood: p.mood,
        aspect: p.aspect,
      };
    }),
    rules: {
      errors: [
        `${SCENE_COUNT.min}-${SCENE_COUNT.max} scenes; total length ${TOTAL_SECONDS.min}-${TOTAL_SECONDS.max} s.`,
        "The first scene is hook; the last scene is logo-outro.",
        "At most one logo-reveal and at most one logo-outro.",
        "No two adjacent scenes share a type.",
        "Scene ids are unique lowercase slugs (s1, s2, ...).",
        `Scene beats within the type's range, and every shot at least ${MIN_SHOT_SECONDS} s at the chosen bpm.`,
        `Each vo line fits its scene (words / ${VO_WORDS_PER_SECOND} <= seconds - ${VO_TAIL_SECONDS}).`,
        "Each scene's animation fits its beats and then holds (add beats or cut copy).",
        `Every text field is within its character limit; the hook has at most ${L.hook.totalWords} words across its lines.`,
        "Every action target and zoom anchor exists in its screen; action beats strictly increase within 1..beats-1; type actions have text.",
        "Screen item ids are unique; analytics screens have a chart.",
        "hook style stat needs stat; style words needs stat null. tagline emphasis appears in text.",
        "music.dropSceneId refers to a scene.",
        `Palette contrast: ink vs bg >= ${CONTRAST.inkOnBg}:1, accent vs bg >= ${CONTRAST.accentOnBg}:1.`,
        "voiceover upload needs audioUrl; tts needs provider and voice; a voiceover mode other than none needs vo lines.",
      ],
      warnings: [
        `Bars: the beats before the drop scene, and the total beats, are multiples of ${BEATS_PER_BAR}.`,
        `Transitions: cut almost everywhere; at most ${MAX_NON_CUT_TRANSITIONS} others per film (whip or zoom into the drop scene, fade into logo-outro), never two non-cut in a row.`,
        "Captions: false when voiceover mode is none; true when it is upload or tts.",
        "URLs: brand.url, cta.url and logo-outro.url are all null or all the identical string.",
        `One accent colour: accent2 is null or within ${ACCENT2_MAX_HUE_DELTA} degrees of hue of accent (a gradient stop).`,
        "bg and surface stay near-neutral.",
        `muted vs bg and vs surface >= ${CONTRAST.mutedOnBg}:1; ink vs surface >= ${CONTRAST.inkOnSurface}:1.`,
        "Set music.dropSceneId to the logo-reveal, at least 2 s in.",
        `feature-demo actions at least ${ACTION_MIN_GAP_BEATS} beats apart, the last by beats - ${ACTION_TAIL_BEATS}; zoom targets an action; text is null on move/click actions.`,
        "Feature cards use different icons; 9:16 films use the social-reel preset.",
      ],
      enforcedByBlocks: ["At most 4 distinct type sizes (the preset's type scale).", "Safe zones and layouts for 16:9, 9:16 and 1:1."],
    },
    vocab: {
      transitions: TRANSITIONS,
      fonts: FONT_FAMILIES,
      backgrounds: BACKGROUNDS,
      moods: MOODS,
      sceneTypes: SCENE_TYPES,
      icons: ICONS,
      iconNaming: "lucide icon names in kebab-case, e.g. chart-line, shield-check",
    },
    craft: [
      "Story arc for a SaaS launch: hook -> problem (optional) -> logo-reveal (music drop) -> prompt -> agent-working -> ui-showcase or feature-demo (one continuous task) -> more feature-demo / feature-grid once / stat only with a user-given number -> tagline -> cta -> logo-outro.",
      "Shots of 2.5-4 s read best; vary scene types and beat counts; let the blocks' inner motion carry the energy, not transitions.",
      "Write believable product data (names, amounts, times, counts). No lorem ipsum, no real companies or people.",
      "Keep one accent colour; the brand's accent is used for the single thing to look at in each scene.",
      "Write vo lines as short spoken sentences that support, not repeat, the on-screen text.",
      "Sans fonts only: Inter Tight / Inter by default, Geist for technical products, Figtree or Sora for friendly consumer ones.",
    ],
  };
}

export type Catalog = ReturnType<typeof buildCatalog>;
