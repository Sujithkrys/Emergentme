/**
 * buildTimeline(spec): the shared clock for video and audio.
 * fps 30, framesPerBeat = round(fps * 60 / bpm), scenes back to back, every cut on a beat.
 * Scene-local events come from schedules.ts; this file only offsets them and adds the
 * scene-boundary events (cut, whoosh, riser, drop).
 */
import {
  FPS,
  TRANSITION_FRAMES,
  scheduleScene,
  splitWords,
  type EventKind,
  type SceneSchedule,
} from "./schedules.js";
import type { Aspect, Resolution, Scene, Transition, VideoSpec } from "./spec.js";
import { formatStat } from "./schedules.js";

export { FPS, TRANSITION_FRAMES };

/** Words per second used to estimate voiceover length. */
export const VO_WORDS_PER_SECOND = 2.6;
/** Seconds of silence a VO slot leaves at the end of its scene. */
export const VO_TAIL_SECONDS = 0.3;
/** VO starts this many frames after the scene's first frame (0: on the cut). The slot ends VO_TAIL_SECONDS before the next cut. */
export const VO_LEAD_FRAMES = 0;

export const SIZES: Record<Resolution, Record<Aspect, { width: number; height: number }>> = {
  "1080p": {
    "16:9": { width: 1920, height: 1080 },
    "9:16": { width: 1080, height: 1920 },
    "1:1": { width: 1080, height: 1080 },
  },
  "720p": {
    "16:9": { width: 1280, height: 720 },
    "9:16": { width: 720, height: 1280 },
    "1:1": { width: 720, height: 720 },
  },
};

export function frameSize(aspect: Aspect, resolution: Resolution): { width: number; height: number } {
  return { ...SIZES[resolution][aspect] };
}

export function framesPerBeatFor(bpm: number): number {
  return Math.round((FPS * 60) / bpm);
}

export interface TimelineScene {
  id: string;
  type: Scene["type"];
  from: number;
  durationInFrames: number;
  /** Scene-local hero frame (fully composed), for stills. Absolute frame = from + heroFrame. */
  heroFrame: number;
  transition: Transition;
  summary: string;
}

export interface TimelineEvent {
  frame: number;
  kind: EventKind;
  sceneId: string;
  strength: number;
}

export interface VoSlot {
  sceneId: string;
  from: number;
  durationInFrames: number;
  text: string;
  estSeconds: number;
}

export interface Timeline {
  fps: number;
  framesPerBeat: number;
  totalFrames: number;
  width: number;
  height: number;
  scenes: TimelineScene[];
  events: TimelineEvent[];
  voSlots: VoSlot[];
}

const WHOOSH_STRENGTH: Partial<Record<Transition, number>> = { whip: 0.9, zoom: 0.7, rise: 0.5, blur: 0.4 };

export function estimateVoSeconds(text: string): number {
  return Math.round((splitWords(text).length / VO_WORDS_PER_SECOND) * 100) / 100;
}

function quote(s: string, max = 60): string {
  const t = s.length > max ? `${s.slice(0, max - 1)}…` : s;
  return `"${t}"`;
}

/** One-line visual description of a scene (used for the Script tab and the QA prompt). */
export function summarizeScene(scene: Scene, brandName: string): string {
  switch (scene.type) {
    case "hook":
      return scene.props.style === "stat" && scene.props.stat
        ? `Big stat ${quote(scene.props.stat.value)} slams in with label ${quote(scene.props.stat.label)}, then ${scene.props.lines.map((l) => quote(l)).join(" / ")}`
        : `Words appear one by one: ${scene.props.lines.map((l) => quote(l)).join(" / ")}`;
    case "problem":
      return `Headline ${quote(scene.props.headline)} over ${scene.props.pains.length} jittering pain cards: ${scene.props.pains.map((p) => quote(p, 40)).join(", ")}`;
    case "logo-reveal":
      return `${brandName} mark and name reveal${scene.props.tagline ? ` with tagline ${quote(scene.props.tagline)}` : ""}`;
    case "prompt":
      return `Composer${scene.props.label ? ` labelled ${quote(scene.props.label)}` : ""}: ${quote(scene.props.text, 70)} is typed, then ${quote(scene.props.submit)} is pressed`;
    case "agent-working":
      return `Agent panel ${quote(scene.props.title)} ticks through ${scene.props.steps.length} steps: ${scene.props.steps.map((s) => quote(s, 36)).join(", ")}`;
    case "ui-showcase":
      return `${scene.props.screen.appName} ${scene.props.screen.kind} view ${quote(scene.props.screen.title)} revealed in depth with a ${scene.props.camera} camera move${scene.props.headline ? `, headline ${quote(scene.props.headline)}` : ""}`;
    case "feature-demo": {
      const acts = scene.props.actions.map((a) => `${a.kind} ${a.target}${a.text ? ` ${quote(a.text, 30)}` : ""}`).join(", then ");
      return `Headline ${quote(scene.props.headline)}; cursor drives ${scene.props.screen.appName} ${scene.props.screen.kind}: ${acts}${scene.props.zoom ? `; zoom-punch on ${scene.props.zoom}` : ""}`;
    }
    case "feature-grid":
      return `${scene.props.items.length} feature cards stagger in${scene.props.headline ? ` under ${quote(scene.props.headline)}` : ""}: ${scene.props.items.map((i) => quote(i.title, 30)).join(", ")}`;
    case "stat":
      return `Counter rolls up to ${quote(formatStat(scene.props.value, scene.props))}, label ${quote(scene.props.label)}`;
    case "tagline":
      return `Payoff line ${quote(scene.props.text)}${scene.props.emphasis ? ` with ${quote(scene.props.emphasis)} in the accent colour` : ""}`;
    case "cta":
      return `CTA ${quote(scene.props.headline)}, cursor presses ${quote(scene.props.button)}${scene.props.url ? `, ${quote(scene.props.url)} below` : ""}`;
    case "logo-outro":
      return `Closing ${brandName} lockup${scene.props.url ? ` with ${quote(scene.props.url)}` : ""}, fade to black`;
  }
}

/** Schedules for every scene, in order (handy for the worker and the sound engine). */
export function buildSchedules(spec: VideoSpec): SceneSchedule[] {
  const fpb = framesPerBeatFor(spec.music.bpm);
  return spec.scenes.map((s) => scheduleScene(s, fpb, { brandName: spec.brand.name }));
}

export function buildTimeline(spec: VideoSpec): Timeline {
  const framesPerBeat = framesPerBeatFor(spec.music.bpm);
  const { width, height } = frameSize(spec.meta.aspect, spec.meta.resolution);
  const scenes: TimelineScene[] = [];
  const events: TimelineEvent[] = [];
  const voSlots: VoSlot[] = [];
  let from = 0;
  spec.scenes.forEach((scene, i) => {
    const sched = scheduleScene(scene, framesPerBeat, { brandName: spec.brand.name });
    const durationInFrames = sched.durationInFrames;
    scenes.push({
      id: scene.id,
      type: scene.type,
      from,
      durationInFrames,
      heroFrame: sched.heroFrame,
      transition: scene.transition,
      summary: summarizeScene(scene, spec.brand.name),
    });
    if (i > 0) {
      // A hard cut is marked by the beat itself (the kick); keep its thump faint. Entry effects
      // (fade, rise, zoom, whip, blur) get the full-strength cut under their whoosh.
      events.push({ frame: from, kind: "cut", sceneId: scene.id, strength: scene.transition === "cut" ? 0.2 : 0.5 });
      const w = WHOOSH_STRENGTH[scene.transition];
      if (w !== undefined) events.push({ frame: from, kind: "whoosh", sceneId: scene.id, strength: w });
    }
    if (spec.music.dropSceneId === scene.id) {
      events.push({ frame: from, kind: "riser", sceneId: scene.id, strength: 0.8 });
      events.push({ frame: from, kind: "drop", sceneId: scene.id, strength: 1 });
    }
    for (const e of sched.events) {
      events.push({ frame: from + e.frame, kind: e.kind, sceneId: scene.id, strength: e.strength });
    }
    if (scene.vo) {
      voSlots.push({
        sceneId: scene.id,
        from: from + VO_LEAD_FRAMES,
        durationInFrames: durationInFrames - VO_LEAD_FRAMES - Math.round(VO_TAIL_SECONDS * FPS),
        text: scene.vo,
        estSeconds: estimateVoSeconds(scene.vo),
      });
    }
    from += durationInFrames;
  });
  events.sort((a, b) => a.frame - b.frame);
  return { fps: FPS, framesPerBeat, totalFrames: from, width, height, scenes, events, voSlots };
}
