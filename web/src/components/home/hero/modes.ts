import { AppWindow, Layers, Lightbulb, Smartphone, Video, type LucideIcon } from "lucide-react";
import type { CreateMode, ReferenceKind } from "@/lib/types";
import { BRAND } from "@/config/brand";

export interface ModeConfig {
  id: CreateMode;
  label: string;
  icon: LucideIcon;
  placeholder: string;
  /** Reference chips offered inline after the placeholder */
  references: ReferenceKind[];
  /** Whether the resolution/format settings chip is shown */
  hasSettings: boolean;
}

export const MODES: ModeConfig[] = [
  {
    id: "webapp",
    label: "Web app",
    icon: Layers,
    placeholder: "Describe the web app you want to build",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "mobile",
    label: "Mobile app",
    icon: Smartphone,
    placeholder: "Describe the mobile app you want to build",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "website",
    label: "Website",
    icon: AppWindow,
    placeholder: "Describe your website or add a reference",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "video",
    label: "Video",
    icon: Video,
    placeholder: BRAND.composerPlaceholder,
    references: ["project", "video", "image", "audio", "url"],
    hasSettings: true,
  },
  {
    id: "brainstorm",
    label: "Brainstorm",
    icon: Lightbulb,
    placeholder: "What would you like to explore today?",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
];

export const DEFAULT_MODE: CreateMode = "video";
