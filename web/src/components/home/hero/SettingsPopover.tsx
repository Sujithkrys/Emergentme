"use client";

import clsx from "clsx";
import type { AspectFormat, Resolution, VideoSettings } from "@/lib/types";

export const RESOLUTIONS: { id: Resolution; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "720p", label: "720P" },
  { id: "1080p", label: "1080P" },
];

export const FORMATS: { id: AspectFormat; label: string; ratio?: string; w: number; h: number }[] = [
  { id: "auto", label: "Auto", w: 9.6, h: 9.6 },
  { id: "9:16", label: "Social story", ratio: "9:16", w: 8, h: 11.2 },
  { id: "3:4", label: "Portrait", ratio: "3:4", w: 8, h: 10.4 },
  { id: "1:1", label: "Square", ratio: "1:1", w: 9.6, h: 9.6 },
  { id: "16:9", label: "Landscape", ratio: "16:9", w: 12, h: 8.8 },
];

interface Props {
  value: VideoSettings;
  onChange: (next: VideoSettings) => void;
}

function FormatIcon({ id, w, h }: { id: AspectFormat; w: number; h: number }) {
  return (
    <span className="flex h-[12.8px] w-[12.8px] items-center justify-center" aria-hidden>
      <span
        className="relative flex items-center justify-center rounded-[2px] border-[1.2px] border-[#2a2a2a]"
        style={{ width: w, height: h }}
      >
        {id === "auto" && <span className="h-[2.8px] w-[2.8px] rounded-full bg-[#2a2a2a]" />}
      </span>
    </span>
  );
}

export default function SettingsPopover({ value, onChange }: Props) {
  return (
    <div
      role="dialog"
      aria-label="Video settings"
      className="w-[240px] rounded-[12.8px] border border-[#e6e6e6] bg-white pb-[4px] pt-[12px] shadow-[0_8px_24px_-4.8px_rgba(15,23,42,0.14),0_1.6px_4.8px_rgba(15,23,42,0.05)]"
    >
      <div className="px-[12.8px]">
        <div className="text-[11.2px] leading-[16px] text-[#555]">Resolution</div>
        <div className="mt-[5.6px] flex h-[34.4px] items-center rounded-[9.6px] bg-[#f0f0f0] p-[3.2px]">
          {RESOLUTIONS.map((r) => {
            const selected = value.resolution === r.id;
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...value, resolution: r.id })}
                className={clsx(
                  "h-full flex-1 rounded-[7.2px] text-[13.6px] transition-all duration-150",
                  selected
                    ? "bg-white text-[#1f1f1f] shadow-[0_1px_1.6px_rgba(0,0,0,0.08)]"
                    : "text-[#6b6b6b] hover:text-[#2a2a2a]",
                )}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        <div className="mt-[8.8px] h-px bg-[#ececec]" />
        <div className="mt-[7.2px] text-[11.2px] leading-[16px] text-[#555]">Format</div>
      </div>
      <div className="mt-[4.8px] px-[4.8px]">
        {FORMATS.map((f) => {
          const selected = value.format === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...value, format: f.id })}
              className={clsx(
                "mb-px flex h-[35.2px] w-full items-center gap-[8px] rounded-[9.6px] pl-[10.4px] pr-[8px] text-left transition-colors",
                selected ? "bg-[#ebebeb]" : "hover:bg-[#f5f5f5]",
              )}
            >
              <FormatIcon id={f.id} w={f.w} h={f.h} />
              <span className="flex-1 text-[13.6px] text-[#1f1f1f]">{f.label}</span>
              {f.ratio && <span className="text-[11.2px] text-[#555]">{f.ratio}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
