// Shared data contracts used across the UI. Backend responses will map onto these.

export type CreateMode = "webapp" | "mobile" | "website" | "video" | "brainstorm";

export type Resolution = "auto" | "720p" | "1080p";
export type AspectFormat = "auto" | "9:16" | "3:4" | "1:1" | "16:9";

export interface VideoSettings {
  resolution: Resolution;
  format: AspectFormat;
}

export type ReferenceKind = "project" | "video" | "image" | "audio" | "url";

export type MediaKind = "image" | "video";

/**
 * A piece of media. `gradient` is always drawn as the stand-in; when `src` is set the real
 * image or video is drawn over it once it has loaded (and the gradient stays if it fails).
 */
export interface Media {
  /** CSS background value, e.g. a linear-gradient(...) */
  gradient: string;
  /** Short overlay text drawn on the placeholder */
  label?: string;
  /** Aspect ratio as width / height, e.g. 9/16 */
  aspect?: number;
  /** URL of the real image or video (from the backend). */
  src?: string;
  /** Poster image URL for a video. */
  poster?: string;
  /** What `src` points to. Defaults to "image" when `src` is set. */
  kind?: MediaKind;
}

export type TemplateCategory =
  | "best"
  | "marketing"
  | "explainer"
  | "ugc"
  | "animation"
  | "story";

export interface Template {
  id: string;
  title: string;
  category: TemplateCategory;
  prompt: string;
  media: Media;
  /** Column span in the masonry grid: 1 = narrow (portrait), 3 = wide (landscape) */
  span: 1 | 3;
}

export interface IdeaCard {
  id: string;
  text: string;
  media: Media;
}

export type CanvasSection = "script" | "frames" | "scenes" | "video";

export interface ScriptBeat {
  start: number; // seconds
  end: number;
  visual: string;
  dialogue?: string;
  voiceover?: string;
}

export interface Script {
  title: string;
  durationSec: number;
  orientation: "Portrait" | "Landscape" | "Square";
  renderNote: string;
  language: string;
  concept: string;
  style: string;
  music: string;
  beats: ScriptBeat[];
  approved: boolean;
}

export interface FrameGroup {
  title: string; // e.g. "Shared by you", "Moodboard"
  frames: Media[];
}

export interface Scene {
  id: string;
  index: number;
  description: string;
  media: Media;
}

export interface VideoVersion {
  id: string;
  title: string;
  version: number;
  resolution: string;
  durationLabel: string; // "00:16"
  media: Media;
}

export type ToolStepKind =
  | "skill"
  | "read"
  | "canvas"
  | "file"
  | "video"
  | "audio"
  | "bash"
  | "voice"
  | "questions";

export interface ToolStep {
  id: string;
  kind: ToolStepKind;
  label: string; // "Generated a video segment"
  /** Optional detail block shown when expanded */
  detail?: { title: string; body: string };
}

export type ChatItem =
  | {
      id: string;
      type: "user";
      text: string;
      attachments?: Media[];
      timestamp: string;
    }
  | {
      id: string;
      type: "agent-run";
      durationLabel: string; // "1m 2s"
      summary?: string; // "Explored 2 files, Ran 4 commands, ..."
      steps: ToolStep[];
    }
  | { id: string; type: "agent-text"; text: string }
  | {
      id: string;
      type: "agent-question";
      text: string;
      options: string[];
    }
  | {
      id: string;
      type: "video-result";
      video: VideoVersion;
      timestamp: string;
    };

export type ProjectStatus = "idle" | "working" | "error";

export interface Project {
  id: string;
  title: string;
  /** Pipeline state from the backend; mock projects leave it unset. */
  status?: ProjectStatus;
  /** Last pipeline error from the backend, if any. */
  error?: string | null;
  credits: number;
  chat: ChatItem[];
  script: Script;
  frames: FrameGroup[];
  scenes: Scene[];
  videos: VideoVersion[];
  canvasVersion: number;
}

export type AppTab =
  | { id: "home"; kind: "home"; title: "Home" }
  | { id: string; kind: "project"; title: string; projectId: string };
