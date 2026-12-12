"use client";

import clsx from "clsx";
import { ChevronRight, Image as ImageIcon, Info } from "lucide-react";
import type { CanvasSection } from "@/lib/types";
import { ScenesIcon, ScriptIcon, VideoStackIcon } from "./icons";

export interface CanvasNavCardProps {
  title: string;
  /** Section that is highlighted (the latest produced asset) */
  highlighted: CanvasSection;
  onOpen: (section: CanvasSection) => void;
}

const ROWS: { id: CanvasSection; label: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: "script", label: "Script", Icon: ScriptIcon },
  { id: "frames", label: "Frames", Icon: ImageIcon },
  { id: "scenes", label: "Scenes", Icon: ScenesIcon },
  { id: "video", label: "Video", Icon: VideoStackIcon },
];

export default function CanvasNavCard({ title, highlighted, onOpen }: CanvasNavCardProps) {
  return (
    <div className="w-[248px] rounded-[18px] border border-[#ececee] bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex h-[60px] items-center gap-2 border-b border-[#efeff1] pl-[20px] pr-[22px]">
        <span className="min-w-0 flex-1 truncate text-[17px] text-[#5f6368]" title={title}>
          {title}
        </span>
        <button
          type="button"
          aria-label="Project info"
          title={title}
          className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full text-[#4b5058] transition hover:bg-black/5"
        >
          <Info className="h-[20px] w-[20px]" strokeWidth={1.7} />
        </button>
      </div>

      <div className="flex flex-col px-[15px] pb-[25px] pt-[14px]">
        {ROWS.map(({ id, label, Icon }) => {
          const active = id === highlighted;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onOpen(id)}
              className={clsx(
                "group flex items-center rounded-[12px] pl-[16px] pr-[12px] text-left transition-colors",
                active
                  ? "mt-[5px] h-[60px] bg-[#006be8] text-white shadow-[0_1px_2px_rgba(0,107,232,0.25)] hover:bg-[#005fd0]"
                  : "h-[55px] text-[#1f2329] hover:bg-[#f4f5f7]",
              )}
            >
              <Icon className="h-[27px] w-[27px] shrink-0" strokeWidth={active ? 1.8 : 1.6} />
              <span className={clsx("ml-[16px] flex-1 text-[19.5px] leading-none", active ? "font-semibold" : "font-normal")}>
                {label}
              </span>
              <ChevronRight
                className={clsx("h-[16px] w-[16px] shrink-0 transition-transform group-hover:translate-x-0.5", active ? "text-white" : "text-[#30343a]")}
                strokeWidth={2.2}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
