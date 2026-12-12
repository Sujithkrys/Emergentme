"use client";

import clsx from "clsx";
import { History, Image as ImageIcon, Info, Play, X } from "lucide-react";
import type { CanvasSection, Project } from "@/lib/types";
import { ScenesIcon, ScriptIcon } from "./icons";
import ScriptSection from "./ScriptSection";
import FramesSection from "./FramesSection";
import ScenesSection from "./ScenesSection";
import VideoSection from "./VideoSection";

export interface CanvasPanelProps {
  project: Project;
  section: CanvasSection;
  onSectionChange: (section: CanvasSection) => void;
  onClose: () => void;
}

const TABS: { id: CanvasSection; label: string; icon: React.ReactNode }[] = [
  { id: "script", label: "Script", icon: <ScriptIcon className="h-[13.6px] w-[13.6px]" strokeWidth={1.8} /> },
  { id: "frames", label: "Frames", icon: <ImageIcon className="h-[13.6px] w-[13.6px]" strokeWidth={1.8} /> },
  { id: "scenes", label: "Scenes", icon: <ScenesIcon className="h-[15.2px] w-[15.2px]" strokeWidth={1.8} /> },
  { id: "video", label: "Video", icon: <Play className="h-[12px] w-[12px]" strokeWidth={1.9} /> },
];

export default function CanvasPanel({ project, section, onSectionChange, onClose }: CanvasPanelProps) {
  return (
    <div className="flex h-full flex-col bg-[#fafafa] px-[12.8px] pb-[12.8px] pt-[12.8px]">
      {/* Top bar */}
      <div className="relative flex h-[30.4px] shrink-0 items-center justify-between">
        <button
          type="button"
          className="flex h-[30.4px] items-center gap-[6.4px] rounded-[6.4px] border border-[#e6e7ea] bg-white pl-[8px] pr-[8px] text-[14.4px] font-medium text-[#1f2329] shadow-[0_1px_1.6px_rgba(15,23,42,0.04)] transition hover:bg-[#f7f8f9]"
        >
          <History className="h-[14.4px] w-[14.4px]" strokeWidth={2} />
          Version {project.canvasVersion}
        </button>

        <div
          role="tablist"
          aria-label="Canvas sections"
          className="absolute left-1/2 top-0 flex h-[30.4px] -translate-x-1/2 items-center gap-[1.6px] rounded-[6.4px] border border-[#e6e7ea] bg-white p-[1.6px] shadow-[0_1px_1.6px_rgba(15,23,42,0.04)]"
        >
          {TABS.map((t) => {
            const active = t.id === section;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSectionChange(t.id)}
                className={clsx(
                  "flex h-[25.6px] w-[100.8px] items-center justify-center gap-[6.4px] rounded-[4.8px] text-[14.4px] transition-colors",
                  active ? "bg-[#ededef] font-medium text-[#1f2329]" : "text-[#6b7079] hover:bg-[#f5f5f7] hover:text-[#30343a]",
                )}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-[11.2px] pr-[4.8px]">
          <button
            type="button"
            aria-label="Canvas info"
            className="flex h-[22.4px] w-[22.4px] items-center justify-center rounded-full text-[#4b5058] transition hover:bg-black/5"
          >
            <Info className="h-[16px] w-[16px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            aria-label="Close canvas"
            onClick={onClose}
            className="flex h-[22.4px] w-[22.4px] items-center justify-center rounded-full text-[#4b5058] transition hover:bg-black/5"
          >
            <X className="h-[13.6px] w-[13.6px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="bg-canvas-dots mt-[13.6px] min-h-0 flex-1 overflow-hidden rounded-[14.4px] border border-[#ececee] shadow-[0_1px_3.2px_rgba(15,23,42,0.05)]">
        <div key={section} className="h-full">
          {section === "script" && <ScriptSection script={project.script} />}
          {section === "frames" && <FramesSection groups={project.frames} approved={project.script.approved} />}
          {section === "scenes" && <ScenesSection scenes={project.scenes} approved={project.script.approved} />}
          {section === "video" && <VideoSection videos={project.videos} />}
        </div>
      </div>
    </div>
  );
}
