import type { ComponentType } from "react";
import type { CreateMode, ReferenceKind } from "@/lib/types";
import { BulbIcon, BrowserIcon, CameraIcon, LayersIcon, PhoneIcon } from "./icons";

export interface ModeConfig {
  id: CreateMode;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  placeholder: string;
  /** Reference chips offered inline after the placeholder */
  references: ReferenceKind[];
  /** Whether the resolution/format ("Adaptive") control is shown */
  hasSettings: boolean;
}

export const MODES: ModeConfig[] = [
  {
    id: "webapp",
    label: "Web app",
    icon: LayersIcon,
    placeholder: "Describe the web app you want to build",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "mobile",
    label: "Mobile app",
    icon: PhoneIcon,
    placeholder: "Describe the mobile app you want to build",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "website",
    label: "Website",
    icon: BrowserIcon,
    placeholder: "Describe your website or add a reference",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
  {
    id: "video",
    label: "Video",
    icon: CameraIcon,
    placeholder: "Describe your idea or add a reference",
    references: ["project", "video", "image", "audio", "url"],
    hasSettings: true,
  },
  {
    id: "brainstorm",
    label: "Brainstorm",
    icon: BulbIcon,
    placeholder: "What would you like to explore today?",
    references: ["project", "image", "url"],
    hasSettings: false,
  },
];

export const DEFAULT_MODE: CreateMode = "video";
