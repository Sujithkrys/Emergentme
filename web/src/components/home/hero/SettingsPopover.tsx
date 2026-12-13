"use client";

import clsx from "clsx";
import type { VideoSettings } from "@/lib/types";
import { FORMATS, RESOLUTIONS } from "./data";
import { FormatGlyph } from "./icons";

interface Props {
  value: VideoSettings;
  onChange: (next: VideoSettings) => void;
}

const LABEL = "px-2 pb-1 pt-2 text-[12px] font-medium leading-4 text-[#6f7173]";

/** Resolution segmented control + format list, opened from the "Adaptive" button. */
export default function SettingsPopover({ value, onChange }: Props) {
  const resIndex = Math.max(
    0,
    RESOLUTIONS.findIndex((r) => r.id === value.resolution),
  );

  return (
    <div
      role="dialog"
      aria-label="Video settings"
      className="flex w-[240px] min-w-[8rem] flex-col rounded-[16px] border border-[#ebebeb] bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_32px_-12px_rgba(0,0,0,0.06)]"
    >
      <div className="flex flex-col">
        <div className={LABEL}>Resolution</div>
        <div role="radiogroup" aria-label="Resolution" className="mx-2 mb-2 grid grid-cols-3 rounded-[12px] bg-[#ebebeb] p-1">
          <span
            aria-hidden
            className="col-start-1 row-start-1 h-7 rounded-[8px] border border-[#ebebeb] bg-white shadow-[0_0_2px_rgba(0,0,0,0.04)] transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${resIndex * 100}%)` }}
          />
          {RESOLUTIONS.map((r, i) => {
            const selected = i === resIndex;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ ...value, resolution: r.id })}
                className={clsx(
                  "relative z-10 row-start-1 flex h-7 min-w-0 items-center justify-center rounded-[8px] p-1 text-center text-[14px] font-medium leading-4 transition-colors duration-200",
                  selected ? "text-[#212121]" : "text-[#6f7173] hover:text-[#212121]",
                )}
                style={{ gridColumnStart: i + 1 }}
              >
                {r.label}
              </button>
            );
          })}
        </div>
        <div className="mx-2 h-px bg-[#ebebeb]" />
      </div>
      <div className="flex flex-col">
        <div className={clsx(LABEL, "flex items-center")}>Format</div>
        <div role="radiogroup" aria-label="Format" className="flex flex-col">
          {FORMATS.map((f) => {
            const selected = value.format === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ ...value, format: f.id })}
                className={clsx(
                  "flex w-full items-center gap-2 rounded-[12px] p-2 text-left text-[14px] font-medium text-[#212121] outline-none transition-colors hover:bg-[#ebebeb] focus-visible:bg-[#ebebeb]",
                  selected && "bg-[#ebebeb]",
                )}
              >
                <FormatGlyph format={f.id} className="shrink-0" />
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate leading-5">{f.label}</span>
                  {f.ratio && (
                    <span className="shrink-0 text-right text-[12px] leading-4 text-[#6f7173]">{f.ratio}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
