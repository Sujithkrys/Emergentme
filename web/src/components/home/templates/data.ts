import { GRADIENTS as G, TEMPLATE_CATEGORIES, TEMPLATES } from "@/lib/mock-data";
import type { ProjectSummary } from "@/lib/api";
import type { Media, Template, TemplateCategory } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Gallery layout                                                      */
/* ------------------------------------------------------------------ */

/** p = portrait 9:16, l = landscape 16:9, s = square 1:1 */
export type TileShape = "p" | "l" | "s";

export const SHAPE_ASPECT: Record<TileShape, number> = {
  p: 9 / 16,
  l: 16 / 9,
  s: 1,
};

/**
 * Every row holds four tiles and is justified to the full gallery width, so a
 * row's height follows from its tiles' aspect ratios (e.g. P L L P = 313px on
 * a 1505px wide page). The row recipes mirror the reference gallery rhythm.
 */
const ROWS: Record<TemplateCategory, string[]> = {
  best: ["pllp", "plpl", "llpp", "lppl", "lppp", "plpp"],
  marketing: ["llll", "llll", "psll", "plpp", "lplp", "lppl"],
  explainer: ["plpl", "lplp", "llll"],
  ugc: ["pppp", "pppp", "pppp", "pppp", "pppp", "pplp"],
  animation: ["lppl", "llll", "llll", "llll", "lllp"],
  story: ["llll", "pllp"],
};

/* ------------------------------------------------------------------ */
/* Extra demo templates (our own titles) to fill out the gallery       */
/* ------------------------------------------------------------------ */

const PALETTE = [
  G.ocean, G.dusk, G.rose, G.coral, G.sand, G.mint, G.slate, G.ember,
  G.cafe, G.night, G.citrus, G.violet, G.forest,
];

const EXTRA_TITLES: Record<TemplateCategory, string[]> = {
  best: [
    "Latte Art Slow-Mo",
    "Morning Commute Vlog",
    "Desk Setup Tour",
    "Recipe In 30 Seconds",
    "Gym Bag Essentials",
    "Rooftop Golden Hour",
    "Studio Light Test",
    "Pet Cam Surprise",
  ],
  marketing: [
    "Flash Sale Countdown",
    "Subscription Box Reveal",
    "Before & After Glow",
    "Loyalty App Promo",
    "Grand Opening Invite",
    "Holiday Gift Guide",
    "Founder Thank-You Ad",
    "Price Drop Alert",
    "Bundle Deal Spotlight",
    "Weekend Brunch Promo",
    "New Flavor Drop",
    "Limited Edition Tease",
    "Customer Love Wall",
    "Free Shipping Push",
    "Seasonal Menu Ad",
    "App Store Launch",
  ],
  explainer: [
    "Onboarding In Three Steps",
    "Pricing Plans Explained",
    "Integration Quick Tour",
    "Data Privacy Basics",
    "Dashboard Deep Dive",
    "Team Workspace Intro",
    "Checkout Flow Demo",
    "Support Center Guide",
  ],
  ugc: [
    "Packing Order ASMR",
    "Skincare Night Routine",
    "Coffee Taste Test",
    "Outfit Check Mirror",
    "Work Bag Unpack",
    "Kitchen Gadget Review",
    "Weekend Reset",
    "Smoothie Challenge",
    "Commute Earbuds Review",
    "Desk Snack Ranking",
    "Plant Care Diary",
    "Gift Wrapping Hack",
    "Salon Day Reveal",
    "Campus Tour Vlog",
    "Sneaker Unboxing",
    "Late Night Study",
    "Road Trip Packing",
    "Home Barista Fail",
  ],
  animation: [
    "Paper Cutout Story",
    "Isometric City Build",
    "Neon Line Loop",
    "Watercolor Postcard",
    "Toy Robot Adventure",
    "Origami Unfold",
    "Retro Arcade Title",
    "Bouncy Type Intro",
    "Space Cadet Cartoon",
    "Liquid Shape Morph",
    "Sticker Pack Pop",
    "Chalkboard Doodles",
    "3D Product Spin",
    "Cozy Cabin Loop",
    "Comic Panel Recap",
    "Mascot Wave Hello",
  ],
  story: [
    "Last Train Home",
    "Letters To My City",
    "The Night Shift",
    "Summer We Opened",
  ],
};

function extraTemplate(category: TemplateCategory, title: string, i: number): Template {
  return {
    id: `x-${category}-${i}`,
    category,
    title,
    span: 1,
    prompt: `Create a ${title.toLowerCase()} video for my brand`,
    media: { gradient: PALETTE[(i * 5 + category.length) % PALETTE.length] },
  };
}

/* ------------------------------------------------------------------ */
/* Built sections                                                      */
/* ------------------------------------------------------------------ */

export interface GalleryTile {
  template: Template;
  shape: TileShape;
}

export interface GallerySection {
  id: TemplateCategory;
  label: string;
  heading: string;
  subheading: string;
  rows: GalleryTile[][];
}

export const GALLERY: GallerySection[] = TEMPLATE_CATEGORIES.map((c) => {
  const pool = [
    ...TEMPLATES.filter((t) => t.category === c.id),
    ...EXTRA_TITLES[c.id].map((title, i) => extraTemplate(c.id, title, i)),
  ];
  let n = 0;
  const rows = ROWS[c.id].map((recipe) =>
    recipe.split("").map((ch) => {
      const template = pool[n % pool.length];
      n += 1;
      return { template, shape: ch as TileShape };
    }),
  );
  return { id: c.id, label: c.label, heading: c.heading, subheading: c.subheading, rows };
});

/** All gallery templates, for looking up saved ones. */
export const ALL_TILES: GalleryTile[] = GALLERY.flatMap((s) => s.rows.flat());

/* ------------------------------------------------------------------ */
/* My videos (mock)                                                    */
/* ------------------------------------------------------------------ */

export interface MyVideoItem {
  id: string;
  title: string;
  updatedDays: number;
  media: Media;
  /** Set for videos that come from the backend; opening the row opens the project. */
  projectId?: string;
}

/** A backend project row as a "My videos" item: its poster over a stable gradient. */
export function myVideoFromSummary(p: ProjectSummary, now: number): MyVideoItem {
  let h = 0;
  for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const updated = Date.parse(p.updatedAt);
  return {
    id: p.id,
    projectId: p.id,
    title: p.title || "Untitled video",
    updatedDays: Number.isFinite(updated) ? Math.max(0, Math.floor((now - updated) / 86_400_000)) : 0,
    media: {
      gradient: PALETTE[h % PALETTE.length],
      ...(p.posterUrl ? { src: p.posterUrl, kind: "image" as const } : {}),
    },
  };
}

export const MY_VIDEO_ITEMS: MyVideoItem[] = [
  { id: "mv1", title: "Lumen Coffee Launch Ad", updatedDays: 6, media: { gradient: G.cafe } },
  { id: "mv2", title: "Lumen Coffee Barista Scene One", updatedDays: 6, media: { gradient: G.sand } },
  { id: "mv3", title: "Maya Morning Routine Reel", updatedDays: 6, media: { gradient: G.rose } },
  { id: "mv4", title: "Spark Energy Launch Teaser", updatedDays: 6, media: { gradient: G.citrus } },
  { id: "mv5", title: "Lumen Coffee Instagram Reel", updatedDays: 7, media: { gradient: G.ember } },
  { id: "mv6", title: "Spark Night Run Test Clip", updatedDays: 7, media: { gradient: G.night } },
  { id: "mv7", title: "Maya Studio Tour", updatedDays: 7, media: { gradient: G.violet } },
  { id: "mv8", title: "Lumen Coffee Holiday Spot", updatedDays: 8, media: { gradient: G.forest } },
];

export function updatedLabel(days: number) {
  if (days <= 0) return "Updated today";
  if (days === 1) return "Updated 1 day ago";
  return `Updated ${days} days ago`;
}
