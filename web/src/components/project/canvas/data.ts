// Mock data used only by the canvas panel (versions history, frame metadata, project details).
// Lives here so the shared contracts in src/lib stay untouched.
import type { Media, Project } from "@/lib/types";

export interface CanvasVersion {
  version: number;
  /** Date group label shown above the row, e.g. "Dec 7" */
  day: string;
  time: string;
  /** Latest version shows a thumbnail of the render; older ones show a camera icon */
  thumb?: Media;
}

const VERSION_TIMES: { day: string; time: string }[] = [
  { day: "Dec 6", time: "11:27 PM" },
  { day: "Dec 6", time: "11:56 PM" },
  { day: "Dec 7", time: "12:28 AM" },
  { day: "Dec 7", time: "9:14 AM" },
  { day: "Dec 7", time: "10:02 AM" },
];

/** Newest first, one entry per canvas version. */
export function versionsFor(project: Project): CanvasVersion[] {
  const latest = project.videos[project.videos.length - 1];
  const out: CanvasVersion[] = [];
  for (let v = project.canvasVersion; v >= 1; v--) {
    const t = VERSION_TIMES[v - 1] ?? { day: "Today", time: "Just now" };
    out.push({ version: v, day: t.day, time: t.time, thumb: v === project.canvasVersion ? latest?.media : undefined });
  }
  return out;
}

export interface FrameMeta {
  /** File name shown in the hover overlay and the lightbox title */
  name: string;
  description?: string;
  aspect: number;
}

/** Extra presentation data for frames, keyed by the frame label from the project data. */
const FRAME_META: Record<string, FrameMeta> = {
  "Maya & Spark": { name: "Dawn Café with Hooded Robot Barista.png", aspect: 9 / 16 },
  "Maya – character sheet": { name: "Low-Poly Café Owner Character Sheet.png", aspect: 2 / 3 },
  "Spark – character sheet": { name: "Spark Hooded and Revealed Forms.png", aspect: 2 / 3 },
  Wardrobe: { name: "Maya", description: "Maya character sheet", aspect: 2 / 3 },
  "Robot armour": {
    name: "Spark",
    description: "Spark: top row hooded (clips 1–4), bottom row revealed",
    aspect: 2 / 3,
  },
  "Café at dawn": {
    name: "Café set",
    description: "Café at dawn, Maya left, Spark right on the counter",
    aspect: 9 / 16,
  },
};

export function frameMeta(media: Media, index: number): FrameMeta {
  const meta = media.label ? FRAME_META[media.label] : undefined;
  return meta ?? { name: media.label ? `${media.label}.png` : `Frame ${index + 1}.png`, aspect: media.aspect ?? 2 / 3 };
}

export interface ProjectDetails {
  creditsSpent: string;
  createdOn: string;
  projectId: string;
}

/** Deterministic UUID-looking id so every project shows a stable value. */
function fakeUuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1b873593;
  const hex: string[] = [];
  for (let round = 0; hex.join("").length < 32; round++) {
    for (let i = 0; i < seed.length; i++) {
      const c = seed.charCodeAt(i) + round * 31;
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ (c << 3), 2246822507) >>> 0;
    }
    hex.push(h1.toString(16).padStart(8, "0"), h2.toString(16).padStart(8, "0"));
  }
  const s = hex.join("").slice(0, 32);
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20, 32)}`;
}

export function detailsFor(project: Project): ProjectDetails {
  const demo = project.id === "lumen-launch";
  return {
    creditsSpent: demo ? "48.25" : "0.00",
    createdOn: demo ? "6 December 2026" : "13 December 2026",
    projectId: fakeUuid(project.id),
  };
}

/** Promo countdown end, relative to first render (keeps the timer ticking in the demo). */
export const PROMO_DURATION_MS = ((9 * 24 + 16) * 60 + 28) * 60 * 1000 + 4000;

export const UPSCALE_OPTIONS = [
  { id: "4k", label: "4K", description: "Ultra HD, sharpest for TVs", credits: 7 },
  { id: "1080p", label: "1080p", description: "Full HD, for big screens", current: true },
] as const;

export const POLISH_TIP = {
  title: "Polish video",
  body: "Make a polished version with refined details, so your video shines even more. The story stays the same.",
};
