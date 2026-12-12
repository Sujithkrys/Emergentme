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
  { id: "script", label: "Script", icon: <ScriptIcon className="h-[17px] w-[17px]" strokeWidth={1.8} /> },
  { id: "frames", label: "Frames", icon: <ImageIcon className="h-[17px] w-[17px]" strokeWidth={1.8} /> },
  { id: "scenes", label: "Scenes", icon: <ScenesIcon className="h-[19px] w-[19px]" strokeWidth={1.8} /> },
  { id: "video", label: "Video", icon: <Play className="h-[15px] w-[15px]" strokeWidth={1.9} /> },
];

export default function CanvasPanel({ project, section, onSectionChange, onClose }: CanvasPanelProps) {
  return (
    <div className="flex h-full flex-col bg-[#fafafa] px-[16px] pb-[16px] pt-[16px]">
      {/* Top bar */}
      <div className="relative flex h-[38px] shrink-0 items-center justify-between">
        <button
          type="button"
          className="flex h-[38px] items-center gap-[8px] rounded-[8px] border border-[#e6e7ea] bg-white pl-[10px] pr-[10px] text-[18px] font-medium text-[#1f2329] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:bg-[#f7f8f9]"
        >
          <History className="h-[18px] w-[18px]" strokeWidth={2} />
          Version {project.canvasVersion}
        </button>

        <div
          role="tablist"
          aria-label="Canvas sections"
          className="absolute left-1/2 top-0 flex h-[38px] -translate-x-1/2 items-center gap-[2px] rounded-[8px] border border-[#e6e7ea] bg-white p-[2px] shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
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
                  "flex h-[32px] w-[126px] items-center justify-center gap-[8px] rounded-[6px] text-[18px] transition-colors",
                  active ? "bg-[#ededef] font-medium text-[#1f2329]" : "text-[#6b7079] hover:bg-[#f5f5f7] hover:text-[#30343a]",
                )}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-[14px] pr-[6px]">
          <button
            type="button"
            aria-label="Canvas info"
            className="flex h-[28px] w-[28px] items-center justify-center rounded-full text-[#4b5058] transition hover:bg-black/5"
          >
            <Info className="h-[20px] w-[20px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            aria-label="Close canvas"
            onClick={onClose}
            className="flex h-[28px] w-[28px] items-center justify-center rounded-full text-[#4b5058] transition hover:bg-black/5"
          >
            <X className="h-[17px] w-[17px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="bg-canvas-dots mt-[17px] min-h-0 flex-1 overflow-hidden rounded-[18px] border border-[#ececee] shadow-[0_1px_4px_rgba(15,23,42,0.05)]">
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
