import type {
  IdeaCard,
  Project,
  Template,
  TemplateCategory,
} from "./types";

// ---------- gradient palette for placeholder media ----------
const G = {
  dusk: "linear-gradient(160deg,#1e1b4b 0%,#4338ca 55%,#a5b4fc 100%)",
  ember: "linear-gradient(160deg,#7c2d12 0%,#ea580c 55%,#fed7aa 100%)",
  mint: "linear-gradient(160deg,#064e3b 0%,#10b981 55%,#d1fae5 100%)",
  rose: "linear-gradient(160deg,#831843 0%,#ec4899 55%,#fbcfe8 100%)",
  ocean: "linear-gradient(160deg,#0c4a6e 0%,#0ea5e9 55%,#e0f2fe 100%)",
  sand: "linear-gradient(160deg,#78350f 0%,#d97706 55%,#fef3c7 100%)",
  night: "linear-gradient(160deg,#020617 0%,#1e293b 60%,#7c3aed 100%)",
  forest: "linear-gradient(160deg,#14532d 0%,#65a30d 60%,#ecfccb 100%)",
  coral: "linear-gradient(160deg,#9f1239 0%,#f43f5e 55%,#ffe4e6 100%)",
  slate: "linear-gradient(160deg,#0f172a 0%,#475569 60%,#e2e8f0 100%)",
  citrus: "linear-gradient(160deg,#365314 0%,#a3e635 55%,#fef9c3 100%)",
  violet: "linear-gradient(160deg,#2e1065 0%,#8b5cf6 55%,#ede9fe 100%)",
  cafe: "linear-gradient(160deg,#1c1917 0%,#92400e 50%,#fbbf24 100%)",
} as const;

export const GRADIENTS = G;

// ---------- template gallery ----------
export const TEMPLATE_CATEGORIES: {
  id: TemplateCategory;
  label: string;
  heading: string;
  subheading: string;
}[] = [
  {
    id: "best",
    label: "Best picks",
    heading: "Best picks",
    subheading: "Trending formats people are remixing right now",
  },
  {
    id: "marketing",
    label: "Marketing Ads",
    heading: "Marketing Ads",
    subheading: "Thumb-stopping ads that sell your product or offer",
  },
  {
    id: "explainer",
    label: "Explainer Videos",
    heading: "Explainer Videos",
    subheading: "Make your product easy to understand in seconds",
  },
  {
    id: "ugc",
    label: "UGC",
    heading: "UGC",
    subheading: "Creator-style videos that feel native to the feed",
  },
  {
    id: "animation",
    label: "Animation",
    heading: "Animation",
    subheading: "Characters, motion graphics and stylised worlds",
  },
  {
    id: "story",
    label: "Story & Film",
    heading: "Story & Film",
    subheading: "Cinematic shorts with a beginning, middle and end",
  },
];

const t = (
  id: string,
  category: TemplateCategory,
  title: string,
  gradient: string,
  span: 1 | 3,
  label?: string,
): Template => ({
  id,
  category,
  title,
  span,
  prompt: `Create a ${title.toLowerCase()} video for my brand`,
  media: { gradient, label, aspect: span === 1 ? 9 / 16 : 16 / 9 },
});

export const TEMPLATES: Template[] = [
  // best picks
  t("b1", "best", "Street Selfie Reaction", G.ocean, 1),
  t("b2", "best", "Product Command Center", G.dusk, 3, "Command Center"),
  t("b3", "best", "Birthday Glam Drop", G.rose, 3, "Party mode"),
  t("b4", "best", "Try-On Haul", G.coral, 1),
  t("b5", "best", "First Bite ASMR", G.sand, 1),
  t("b6", "best", "Animated Beach Day", G.mint, 3),
  t("b7", "best", "Talking Head Hook", G.slate, 1),
  t("b8", "best", "Privacy Feature Reveal", G.ember, 3, "hide."),
  t("b9", "best", "Creator Desk Pitch Ad", G.cafe, 3),
  t("b10", "best", "Six Steps Explainer", G.mint, 3, "Get started in 6 simple steps"),
  t("b11", "best", "Top-Down Unboxing", G.sand, 1),
  t("b12", "best", "Remote Work Walk-Talk", G.slate, 1, "Work from anywhere."),
  t("b13", "best", "Temple Duel", G.night, 3),
  t("b14", "best", "City Stroll POV", G.coral, 1),
  t("b15", "best", "Security Cam Gag", G.ocean, 1),
  t("b16", "best", "Energy Drink Burst", G.citrus, 3, "Fresh. Fast."),
  // marketing
  t("m1", "marketing", "Kinetic Type Teaser", G.night, 3, "can"),
  t("m2", "marketing", "Booking Assistant Ad", G.violet, 3, "Handle every guest"),
  t("m3", "marketing", "Heartland Truck Spot", G.forest, 3),
  t("m4", "marketing", "Dream Big Portrait", G.sand, 3, "Dream the possibilities"),
  t("m5", "marketing", "Morning Routine Hook", G.dusk, 3, "Every morning,"),
  t("m6", "marketing", "Receipt Scanner Demo", G.cafe, 3, "Scan receipts"),
  t("m7", "marketing", "Look Sharp Sneaker", G.ember, 3, "LOOK SHARP / MOVE SMART"),
  t("m8", "marketing", "Lost Phone Moment", G.slate, 3, "Oops. I left my phone there."),
  // explainer
  t("e1", "explainer", "App Walkthrough", G.ocean, 3, "How it works"),
  t("e2", "explainer", "Three Benefit Breakdown", G.mint, 3, "1 · 2 · 3"),
  t("e3", "explainer", "Whiteboard Story", G.slate, 3),
  t("e4", "explainer", "Feature Spotlight", G.violet, 3, "New"),
  // ugc
  t("u1", "ugc", "Honest Review", G.coral, 1),
  t("u2", "ugc", "Get Ready With Me", G.rose, 1),
  t("u3", "ugc", "Day In My Life", G.sand, 1),
  t("u4", "ugc", "Unboxing First Look", G.ember, 1),
  t("u5", "ugc", "Problem / Solution", G.ocean, 1),
  t("u6", "ugc", "Duet Reaction", G.forest, 1),
  // animation
  t("a1", "animation", "Low-Poly Mascot", G.cafe, 3),
  t("a2", "animation", "Claymation Product", G.coral, 3),
  t("a3", "animation", "Pixel Art Intro", G.violet, 3),
  t("a4", "animation", "Logo Morph", G.night, 3, "Your logo"),
  // story
  t("s1", "story", "Founder Origin Story", G.slate, 3),
  t("s2", "story", "Rainy Night Noir", G.night, 3),
  t("s3", "story", "Road Trip Montage", G.sand, 3),
  t("s4", "story", "Kitchen Table Drama", G.cafe, 3),
];

export const IDEAS_SOURCE = "Lumen Coffee Launch Ad";

export const IDEAS: IdeaCard[] = [
  {
    id: "i1",
    text: "A mockumentary-style interview where a low-poly café owner explains how her robot barista took over her socials overnight.",
    media: { gradient: G.cafe, aspect: 1 },
  },
  {
    id: "i2",
    text: "A fast-paced narrative showing a stressed café owner on launch day who is saved by her tiny robot sidekick and a viral reel.",
    media: { gradient: G.ember, aspect: 1 },
  },
];

export const MY_VIDEOS_COUNT = 8;

// ---------- demo project ----------
export const DEMO_PROJECT: Project = {
  id: "lumen-launch",
  title: "Lumen Coffee Launch Ad",
  credits: 0,
  canvasVersion: 3,
  script: {
    title: "SPARK – a Lumen Coffee launch ad",
    durationSec: 45,
    orientation: "Portrait",
    renderNote: "Generated at 480p, final upscale and export 1080×1920, 24 fps",
    language: "English (American)",
    concept:
      "On launch morning Maya finds her new café already has a queue around the block. Her hooded robot barista, Spark, ran the whole campaign overnight, then reveals its friendly self. Stage 1: clips 1 and 2 only.",
    style:
      "Low-poly 3D animated comedy short, warm café at dawn, shot / reverse-shot across the counter, Maya left, Spark right.",
    music: "Deferred to a later stage (ask before any music cost).",
    approved: true,
    beats: [
      {
        start: 0,
        end: 8,
        visual: "The queue: Maya stares at her phone, Spark deadpan on the counter.",
        dialogue: "MAYA: Why are there two hundred people outside? / MAYA: We open tomorrow.",
        voiceover: "SPARK: We open today. / SPARK: I moved it.",
      },
      {
        start: 8,
        end: 16,
        visual: "The reel: Maya leans in, eyes wide; activity card in a later stage.",
        dialogue: "MAYA: You made a reel? / MAYA: I filmed that for forty minutes.",
        voiceover: "SPARK: From the latte art you never posted. / SPARK: Now it's nine seconds.",
      },
      {
        start: 16,
        end: 24,
        visual: "Orders and comments (later stage).",
        dialogue: "MAYA: Who is answering all these comments?",
        voiceover: "SPARK: Every one. / SPARK: ...Me. Three hundred of them.",
      },
      {
        start: 24,
        end: 32,
        visual: "The villain look: slow push-in, lights dim (later stage).",
        dialogue: "MAYA: Then why do you look like a supervillain?",
        voiceover: "SPARK: Opening day is coming...",
      },
      {
        start: 32,
        end: 40,
        visual: "The reveal: hood drops, friendly copper robot with a glowing L (later stage).",
        dialogue: "MAYA: Okay. You can stay.",
        voiceover: "SPARK: ...for your competitors.",
      },
      {
        start: 40,
        end: 45,
        visual: "Code-only end card (later stage).",
        dialogue: "—",
        voiceover: "SPARK: Order ahead at Lumen.",
      },
    ],
  },
  frames: [
    {
      title: "Shared by you",
      frames: [
        { gradient: G.cafe, label: "Maya & Spark", aspect: 3 / 5 },
        { gradient: G.sand, label: "Maya – character sheet", aspect: 3 / 5 },
        { gradient: G.night, label: "Spark – character sheet", aspect: 3 / 5 },
      ],
    },
    {
      title: "Moodboard",
      frames: [
        { gradient: G.sand, label: "Wardrobe", aspect: 3 / 5 },
        { gradient: G.night, label: "Robot armour", aspect: 3 / 5 },
        { gradient: G.cafe, label: "Café at dawn", aspect: 3 / 5 },
      ],
    },
  ],
  scenes: [
    {
      id: "sc1",
      index: 1,
      description:
        "The queue: Maya stunned at her phone, Spark deadpan on the counter; name tag 3.0–6.0 s",
      media: { gradient: G.cafe, aspect: 9 / 16 },
    },
    {
      id: "sc2",
      index: 2,
      description: "The reel: Maya leans in, eyes wide; activity card in a later stage",
      media: { gradient: G.ember, aspect: 9 / 16 },
    },
    {
      id: "sc3",
      index: 3,
      description: "Orders and comments (later stage)",
      media: { gradient: G.sand, aspect: 9 / 16 },
    },
    {
      id: "sc4",
      index: 4,
      description: "The villain look: slow push-in, lights dim (later stage)",
      media: { gradient: G.night, aspect: 9 / 16 },
    },
    {
      id: "sc5",
      index: 5,
      description: "The reveal: hood drops, friendly copper robot (later stage)",
      media: { gradient: G.citrus, aspect: 9 / 16 },
    },
  ],
  videos: [
    {
      id: "v1",
      title: "SPARK v1",
      version: 1,
      resolution: "1080p",
      durationLabel: "00:16",
      media: { gradient: G.cafe, aspect: 9 / 16 },
    },
  ],
  chat: [
    {
      id: "c1",
      type: "user",
      timestamp: "6 Dec, 11:13 PM",
      attachments: [
        { gradient: G.cafe, label: "Scene ref", aspect: 0.56 },
        { gradient: G.sand, label: "Maya", aspect: 0.66 },
        { gradient: G.night, label: "Spark", aspect: 0.66 },
      ],
      text: `NEW REEL: "SPARK" – a Lumen Coffee ad (Lumen is a neighbourhood café launching its order-ahead app). 9:16 vertical, 1080×1920, 24 fps, exactly 45 s.

CREDITS AND STAGES
- The reel is EXACTLY 5 video clips of 8 seconds each, plus a code-only end card.
- STAGED: RIGHT NOW generate ONLY CLIP 1 and CLIP 2, add their captions, and show me a preview. Then STOP and wait for my OK.
- Keep characters consistent with the attached sheets.`,
    },
    {
      id: "c2",
      type: "agent-run",
      durationLabel: "1m 2s",
      steps: [
        { id: "s1", kind: "skill", label: "Load skill" },
        { id: "s2", kind: "read", label: "Read" },
        { id: "s3", kind: "canvas", label: "Updated the canvas" },
      ],
    },
    {
      id: "c3",
      type: "agent-text",
      text: "Hi, I'm your Mintframe director. I'll turn your idea into a video that's ready to post, from concept to final cut.\n\nGreat brief. I'm getting started on your Lumen Coffee ad featuring Maya and Spark now.",
    },
    {
      id: "c4",
      type: "agent-question",
      text: "Your script, references and staging plan for Clips 1 and 2 are clear. One problem: 5 credits won't cover even one 8-second clip. Each 8 s clip costs about 22–24 credits at 1080p, or about 5–7 at 480p with an upscale at the end. How should I go ahead?",
      options: ["Both clips at 480p now", "Clip 1 only at 1080p", "Wait, I'll add credits"],
    },
    {
      id: "c5",
      type: "agent-run",
      durationLabel: "2m 22s",
      summary: "Explored 2 files, Ran 4 commands, Generated 2 video segments, Used 2 voices",
      steps: [
        { id: "s4", kind: "skill", label: "Load skill" },
        { id: "s5", kind: "read", label: "Read" },
        { id: "s6", kind: "canvas", label: "Updated the canvas" },
        { id: "s7", kind: "file", label: "Bulk file writer" },
        { id: "s8", kind: "canvas", label: "Updated the canvas" },
        {
          id: "s9",
          kind: "video",
          label: "Generated a video segment",
          detail: {
            title: "Video generation",
            body: `{
  "model_variant": "high",
  "prompt": "Image 1 is Maya's character sheet: identity and wardrobe only (early-30s woman, short black bob, round glasses, mustard knit sweater, denim apron with a little coffee stain). Image 2 is Spark's character sheet: TOP row = Spark hooded (deep plum low-poly hooded cloak, dark rounded body, glossy visor with two narrow cyan eye slits); BOTTOM row = Spark revealed (copper robot with a glowing L)...",
  "duration_s": 8,
  "aspect": "9:16"
}`,
          },
        },
        { id: "s10", kind: "video", label: "Generated a video segment" },
        { id: "s11", kind: "read", label: "Read" },
        { id: "s12", kind: "voice", label: "Chose a voice" },
        {
          id: "s13",
          kind: "audio",
          label: "Generated audio",
          detail: {
            title: "Create audio",
            body: `{
  "kind": "speech",
  "voice": "spark_dry_v2",
  "previous_text": "Why are there two hundred people outside?",
  "next_text": "We open today."
}`,
          },
        },
        { id: "s14", kind: "audio", label: "Generated audio" },
        { id: "s15", kind: "bash", label: "Execute bash streaming" },
        { id: "s16", kind: "bash", label: "Execute bash streaming" },
      ],
    },
    {
      id: "c6",
      type: "agent-text",
      text: "Clips 1 and 2 are rendering now. You'll be notified when each one finishes, and then I'll add Spark's voice, the captions and the name tag and show you the preview.",
    },
    {
      id: "c7",
      type: "agent-run",
      durationLabel: "4m 7s",
      steps: [
        { id: "s17", kind: "bash", label: "Execute bash streaming" },
        { id: "s18", kind: "file", label: "Bulk file writer" },
      ],
    },
    {
      id: "c8",
      type: "agent-text",
      text: "Clips 1 and 2 are done, with Spark's voice, the captions and the name tag added. Here is the 16-second preview.\n\nIt's 9:16, 1080×1920 and 24 fps, rendered locally for this preview. The proper 1080×1920 upscale costs extra, and I'll show you that cost before doing it.\n\nI've stopped here. Let me know if it's OK to move on to Clips 3 to 5.",
    },
    {
      id: "c9",
      type: "video-result",
      timestamp: "6 Dec '26, 11:27 PM",
      video: {
        id: "v1",
        title: "SPARK v1",
        version: 1,
        resolution: "1080p",
        durationLabel: "00:16",
        media: { gradient: G.cafe, aspect: 9 / 16 },
      },
    },
    {
      id: "c10",
      type: "user",
      timestamp: "6 Dec, 11:35 PM",
      text: `Clips 1 and 2 are APPROVED. Keep them exactly as they are, with these code-only fixes:
- Captions: make them 20% bigger and add a stronger soft dark shadow so they read over the bright pastry case. Keep the cyan "Spark" in clip 1, but make sure it stays readable.
- Name tag "Spark · Lumen barista": about twice the current size, still a white pill with the Lumen logo.`,
    },
    {
      id: "c11",
      type: "agent-run",
      durationLabel: "15s",
      steps: [
        {
          id: "s19",
          kind: "questions",
          label: "Asked you a few questions",
          detail: {
            title: "Ask questions",
            body: `{
  "questions": [
    {
      "id": "stage2_budget",
      "options": [
        { "label": "Go ahead under 22 credits" },
        { "label": "Clips 3 and 4 only" }
      ]
    }
  ]
}`,
          },
        },
      ],
    },
    {
      id: "c12",
      type: "agent-question",
      text: "Clips 1 and 2 cost about 10–15 credits together, so three more clips at the same 480p setting will most likely cost about 15–22. That can't be guaranteed to stay under 15. The music bed adds a small extra amount. Re-voicing Spark isn't needed: all of its lines are already recorded.",
      options: ["Go ahead under 22 credits", "Clips 3 and 4 only", "Wait, I'll add credits"],
    },
  ],
};
