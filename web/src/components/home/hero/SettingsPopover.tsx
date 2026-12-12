"use client";

import clsx from "clsx";
import type { AspectFormat, Resolution, VideoSettings } from "@/lib/types";

export const RESOLUTIONS: { id: Resolution; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "720p", label: "720P" },
  { id: "1080p", label: "1080P" },
];

export const FORMATS: { id: AspectFormat; label: string; ratio?: string; w: number; h: number }[] = [
  { id: "auto", label: "Auto", w: 12, h: 12 },
  { id: "9:16", label: "Social story", ratio: "9:16", w: 10, h: 14 },
  { id: "3:4", label: "Portrait", ratio: "3:4", w: 10, h: 13 },
  { id: "1:1", label: "Square", ratio: "1:1", w: 12, h: 12 },
  { id: "16:9", label: "Landscape", ratio: "16:9", w: 15, h: 11 },
];

interface Props {
  value: VideoSettings;
  onChange: (next: VideoSettings) => void;
}

function FormatIcon({ id, w, h }: { id: AspectFormat; w: number; h: number }) {
  return (
    <span className="flex h-[16px] w-[16px] items-center justify-center" aria-hidden>
      <span
        className="relative flex items-center justify-center rounded-[2.5px] border-[1.5px] border-[#2a2a2a]"
        style={{ width: w, height: h }}
      >
        {id === "auto" && <span className="h-[3.5px] w-[3.5px] rounded-full bg-[#2a2a2a]" />}
      </span>
    </span>
  );
}

export default function SettingsPopover({ value, onChange }: Props) {
  return (
    <div
      role="dialog"
      aria-label="Video settings"
      className="w-[300px] rounded-[16px] border border-[#e6e6e6] bg-white pb-[5px] pt-[15px] shadow-[0_10px_30px_-6px_rgba(15,23,42,0.14),0_2px_6px_rgba(15,23,42,0.05)]"
    >
      <div className="px-[16px]">
        <div className="text-[14px] leading-[20px] text-[#555]">Resolution</div>
        <div className="mt-[7px] flex h-[43px] items-center rounded-[12px] bg-[#f0f0f0] p-[4px]">
          {RESOLUTIONS.map((r) => {
            const selected = value.resolution === r.id;
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...value, resolution: r.id })}
                className={clsx(
                  "h-full flex-1 rounded-[9px] text-[17px] transition-all duration-150",
                  selected
                    ? "bg-white text-[#1f1f1f] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                    : "text-[#6b6b6b] hover:text-[#2a2a2a]",
                )}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        <div className="mt-[11px] h-px bg-[#ececec]" />
        <div className="mt-[9px] text-[14px] leading-[20px] text-[#555]">Format</div>
      </div>
      <div className="mt-[6px] px-[6px]">
        {FORMATS.map((f) => {
          const selected = value.format === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...value, format: f.id })}
              className={clsx(
                "mb-px flex h-[44px] w-full items-center gap-[10px] rounded-[12px] pl-[13px] pr-[10px] text-left transition-colors",
                selected ? "bg-[#ebebeb]" : "hover:bg-[#f5f5f5]",
              )}
            >
              <FormatIcon id={f.id} w={f.w} h={f.h} />
              <span className="flex-1 text-[17px] text-[#1f1f1f]">{f.label}</span>
              {f.ratio && <span className="text-[14px] text-[#555]">{f.ratio}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
