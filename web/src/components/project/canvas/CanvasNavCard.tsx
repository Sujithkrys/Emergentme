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
  /** Opens the project details dialog (optional) */
  onInfo?: () => void;
}

const ROWS: { id: CanvasSection; label: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: "script", label: "Script", Icon: ScriptIcon },
  { id: "frames", label: "Frames", Icon: ImageIcon },
  { id: "scenes", label: "Scenes", Icon: ScenesIcon },
  { id: "video", label: "Video", Icon: VideoStackIcon },
];

/** Floating "Video creation progress" card shown top-right while the canvas panel is hidden. */
export default function CanvasNavCard({ title, highlighted, onOpen, onInfo }: CanvasNavCardProps) {
  return (
    <div
      aria-label="Video creation progress"
      className="relative flex w-[200px] flex-col overflow-clip rounded-[20px] border-[0.8px] border-[#ebebeb] bg-white"
    >
      <div className="flex w-full shrink-0 flex-col items-start border-b-[0.8px] border-[#ebebeb] px-[16px] py-[12px]">
        <div className="flex w-full items-center justify-between gap-[8px]">
          <p className="min-w-0 flex-1 truncate text-[14px] leading-[24px] font-[520] text-[#6f7173]" title={title}>
            {title}
          </p>
          <button
            type="button"
            aria-label="Video details"
            onClick={onInfo}
            className="inline-flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full text-[#6f7173] transition hover:bg-black/[0.06] active:scale-95"
          >
            <Info className="h-[20px] w-[20px]" strokeWidth={1.4} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-[8px] pb-[20px] pl-[12px] pt-[12px]">
        {ROWS.map(({ id, label, Icon }) => {
          const active = id === highlighted;
          return (
            <button
              key={id}
              type="button"
              aria-label={`Open ${label} in canvas`}
              onClick={() => onOpen(id)}
              className={clsx(
                "group relative flex items-center justify-between text-left transition",
                active
                  ? "mr-[12px] h-[48px] rounded-[12px] bg-[#006be8] pr-[4px] text-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:bg-[#0061d4]"
                  : "h-[36px] pr-[16px] text-[#3b3b3b] hover:text-[#212121]",
              )}
            >
              <span className="flex items-center">
                <span className="flex h-[48px] w-[48px] items-center justify-center">
                  <Icon className="h-[24px] w-[24px]" strokeWidth={1.5} />
                </span>
                <span
                  className={clsx(
                    "text-[16px] leading-[24px] tracking-[-0.16px]",
                    active ? "font-[620]" : "font-[520]",
                  )}
                >
                  {label}
                </span>
              </span>
              <span className="flex h-[16px] w-[16px] items-center justify-center">
                <ChevronRight
                  className="h-[16px] w-[16px] transition-transform group-hover:translate-x-[2px]"
                  strokeWidth={1.6}
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Phone version of the card: one row of the four steps above the chat, since a floating card
 * would cover the messages on a narrow screen.
 */
export function CanvasNavStrip({ title, highlighted, onOpen, onInfo }: CanvasNavCardProps) {
  return (
    <nav
      aria-label="Video creation progress"
      className="flex items-center gap-1 rounded-[14px] border-[0.8px] border-[#ebebeb] bg-white p-1 shadow-[0_4px_12px_-6px_rgba(0,0,0,0.12)]"
    >
      <div className="grid min-w-0 flex-1 grid-cols-4 gap-1">
        {ROWS.map(({ id, label, Icon }) => {
          const active = id === highlighted;
          return (
            <button
              key={id}
              type="button"
              aria-label={`Open ${label} in canvas`}
              onClick={() => onOpen(id)}
              className={clsx(
                "flex h-9 min-w-0 items-center justify-center gap-1 rounded-[10px] px-1 text-[13px] leading-5 tracking-[-0.13px] transition-colors",
                active
                  ? "bg-[#006be8] font-[620] text-white"
                  : "font-[520] text-[#3b3b3b] hover:bg-black/[0.04] active:bg-black/[0.06]",
              )}
            >
              {/* The smallest phones drop the icons so the four labels still fit. */}
              <Icon className="hidden h-[18px] w-[18px] shrink-0 min-[380px]:block" strokeWidth={1.5} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label={`Details of ${title}`}
        onClick={onInfo}
        className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-[10px] text-[#6f7173] transition hover:bg-black/[0.06] active:scale-95"
      >
        <Info className="h-[18px] w-[18px]" strokeWidth={1.4} />
      </button>
    </nav>
  );
}
