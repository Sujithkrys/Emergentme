"use client";

import { Bookmark } from "lucide-react";
import { GRADIENTS } from "@/lib/mock-data";
import { ThinX } from "./icons";

/** Miniature drawing of the versions rail used inside the first-visit hint. */
function RailPreview() {
  const rows = [
    { v: "V3", t: "11:47 AM", active: true, g: GRADIENTS.cafe },
    { v: "V2", t: "11:32 AM", active: false, g: GRADIENTS.night },
    { v: "V1", t: "11:05 AM", active: false, g: GRADIENTS.ocean },
  ];
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[8px]" style={{ background: GRADIENTS.slate }}>
      <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_45%,rgba(16,185,129,0.35),transparent_70%)]" />
      <div className="absolute left-[50px] top-[8px] h-[140px] w-[126px] rounded-[6px] bg-white px-[7px] pt-[5px] shadow-[0_4px_14px_rgba(0,0,0,0.25)]">
        <div className="flex h-[20px] items-center gap-[3px] rounded-[4px] p-[2px] shadow-[inset_0_0_0_0.5px_#ebebeb]">
          <span className="flex h-full flex-1 items-center justify-center rounded-[3px] bg-[#ebebeb] text-[8px] font-medium text-[#212121]">
            All
          </span>
          <span className="flex h-full flex-1 items-center justify-center text-[8px] font-medium text-[#6f7173]">Saved</span>
        </div>
        <div className="mt-[7px] flex flex-col gap-[7px]">
          {rows.map((r) => (
            <div
              key={r.v}
              className={`relative flex h-[29px] items-center gap-[6px] rounded-[4px] pl-[1px] ${r.active ? "bg-[#e6f0fa]" : ""}`}
            >
              <span className="h-[26px] w-[26px] shrink-0 rounded-[3px]" style={{ background: r.g }} />
              <span className="flex flex-col gap-[1px]">
                <span className="text-[8px] leading-[10px] font-medium text-[#212121]">{r.v}</span>
                <span className="text-[7px] leading-[9px] text-[#939393]">{r.t}</span>
              </span>
              <Bookmark
                className={`absolute right-[6px] h-[8px] w-[8px] ${r.active ? "fill-[#006be8] text-[#006be8]" : "text-[#c7c7c7]"}`}
                strokeWidth={2}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** First-visit popover under the Version button: "Find all versions..." with a dismiss X. */
/** First-visit tip pointing at the versions button. Desktop only: on phones it would cover the step tabs. */
export default function VersionHint({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div
      role="dialog"
      aria-label="Find all versions of your script, frames and videos here"
      className="absolute left-0 top-[57px] z-30 hidden w-[246px] md:flex flex-col gap-[8px] rounded-[16px] bg-white px-[8px] pb-[12px] pt-[7px] shadow-[inset_0_0_0_1px_#ebebeb,0_4px_16px_rgba(0,0,0,0.04),0_1px_100px_rgba(0,0,0,0.1)]"
    >
      <svg viewBox="0 0 16 12" aria-hidden className="absolute left-[49px] top-[-11px] h-[12px] w-[16px]">
        <path d="M0 12 6.5 1.5C7.2.4 8.8.4 9.5 1.5L16 12" fill="#fff" stroke="#ebebeb" strokeWidth="1" />
        <path d="M0.5 12.2h15" stroke="#fff" strokeWidth="1.6" />
      </svg>
      <div className="relative h-[124px] w-[230px] rounded-[8px] bg-[linear-gradient(#e6f0fa,#fff)]">
        <RailPreview />
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="absolute right-[12px] top-[12px] grid h-[16px] w-[16px] place-items-center rounded-[4px] text-white transition hover:bg-white/20"
        >
          <ThinX className="h-[15px] w-[15px]" strokeWidth={2.2} />
        </button>
      </div>
      <p className="w-[230px] text-center text-[14px] leading-[20px] font-medium text-[#212121]">
        Find all versions of your script, frames and videos here
      </p>
    </div>
  );
}
