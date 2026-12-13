// Demo data owned by the Home hero. Swap for real workspace / agent data later.
import type { AspectFormat, Resolution } from "@/lib/types";

export interface Workspace {
  id: string;
  name: string;
  role: string;
  members: number;
  /** CSS background for the round workspace avatar */
  avatar: string;
}

export const WORKSPACES: Workspace[] = [
  {
    id: "ws-maya",
    name: "Maya's Project",
    role: "Owner",
    members: 1,
    avatar: "linear-gradient(140deg, #62ecfe 12%, #2cf3b4 52%, #00ff66 88%)",
  },
];

export type AgentId = "flash" | "studio";

export const AGENTS: { id: AgentId; name: string; description: string }[] = [
  { id: "flash", name: "Flash", description: "Fast, straight to your finished video" },
  { id: "studio", name: "Studio", description: "Higher quality, shaped step by step" },
];

export const DEFAULT_AGENT: AgentId = "studio";

export const RESOLUTIONS: { id: Resolution; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "720p", label: "720P" },
  { id: "1080p", label: "1080P" },
];

export const FORMATS: { id: AspectFormat; label: string; ratio?: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "9:16", label: "Social story", ratio: "9:16" },
  { id: "3:4", label: "Portrait", ratio: "3:4" },
  { id: "1:1", label: "Square", ratio: "1:1" },
  { id: "16:9", label: "Landscape", ratio: "16:9" },
];

export const PROMO_BADGE_GRADIENT = "linear-gradient(120deg, #0f3d3a 0%, #13795b 55%, #5eead4 100%)";
