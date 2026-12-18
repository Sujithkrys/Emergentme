"use client";

import { useState } from "react";
import clsx from "clsx";
import { Bookmark, Video } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { CanvasVersion } from "./data";
import { FloatingTip } from "./shared";

interface Props {
  versions: CanvasVersion[];
  selected: number;
  onSelect: (version: number) => void;
  saved: Set<number>;
  onToggleSave: (version: number) => void;
}

type Filter = "all" | "saved";

function Row({
  v,
  selected,
  saved,
  onSelect,
  onToggleSave,
}: {
  v: CanvasVersion;
  selected: boolean;
  saved: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
}) {
  const [tipAnchor, setTipAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <div
      className={clsx(
        "group/row relative rounded-[8px] transition-colors",
        selected ? "bg-[#e6f0fa] shadow-[inset_0_0_0_1px_#ebebeb]" : "hover:bg-black/[0.03]",
      )}
    >
      <button
        type="button"
        aria-label={`Version ${v.version}`}
        aria-current={selected}
        onClick={onSelect}
        className="flex h-[44px] w-full items-center gap-[8px] rounded-[8px] py-[2px] pl-[2px] pr-[24px] text-left"
      >
        <span
          className={clsx(
            "flex h-[40px] w-[40px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-white",
            !v.thumb && "border-[0.8px] border-[#ebebeb]",
          )}
        >
          {v.thumb ? (
            <MediaPlaceholder media={v.thumb} className="h-full w-full" />
          ) : (
            <Video className="h-[18px] w-[18px] text-[#6f7173]" strokeWidth={1.5} />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-[4px]">
          <span
            className={clsx(
              "text-[12px]",
              selected ? "leading-[16px] font-medium text-[#212121]" : "leading-[15px] font-normal text-[#3b3b3b]",
            )}
          >
            V{v.version}
          </span>
          <span className="text-[11px] leading-[13px] font-medium text-[#939393]">{v.time}</span>
        </span>
      </button>
      <button
        type="button"
        aria-label={saved ? `Unsave version ${v.version}` : `Save version ${v.version}`}
        aria-pressed={saved}
        onClick={onToggleSave}
        onMouseEnter={(e) => setTipAnchor(e.currentTarget)}
        onMouseLeave={() => setTipAnchor(null)}
        className="absolute right-[6px] top-1/2 flex h-[16px] w-[16px] -translate-y-1/2 items-center justify-center"
      >
        <Bookmark
          className={clsx(
            "h-[16px] w-[16px] transition-colors",
            saved ? "fill-[#006be8] text-[#006be8]" : "text-[#c7c7c7] group-hover/row:text-[#939393]",
          )}
          strokeWidth={1.3}
        />
      </button>
      {!saved && (
        <FloatingTip anchor={tipAnchor} side="right" gap={17}>
          <div className="relative w-[155px] rounded-[8px] bg-[#1c1c1c] p-[12px] text-[12px] leading-[16px] font-[480] text-[#ebebeb] shadow-[0_0_20px_rgba(0,0,0,0.03)]">
            <span className="absolute -left-[6px] top-1/2 h-0 w-0 -translate-y-1/2 border-y-[6px] border-r-[6px] border-y-transparent border-r-[#1c1c1c]" />
            Use save for quick access to this version
          </div>
        </FloatingTip>
      )}
    </div>
  );
}

/** Left rail listing every canvas version, grouped by day, with All / Saved filter. */
export default function VersionsRail({ versions, selected, onSelect, saved, onToggleSave }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const list = filter === "all" ? versions : versions.filter((v) => saved.has(v.version));

  // Group consecutive versions by day; a day only gets a header the first time it appears.
  const groups: { day: string; items: CanvasVersion[]; showHeader: boolean }[] = [];
  const seenDays = new Set<string>();
  for (const v of list) {
    const last = groups[groups.length - 1];
    if (last && last.day === v.day) last.items.push(v);
    else {
      groups.push({ day: v.day, items: [v], showHeader: !seenDays.has(v.day) });
      seenDays.add(v.day);
    }
  }

  return (
    <nav
      aria-label="Versions"
      className="flex h-full w-full shrink-0 flex-col md:w-[196px] gap-[12px] rounded-[16px] bg-white p-[16px] shadow-[inset_0_0_0_1px_#ebebeb,0_4px_2px_rgba(0,0,0,0.05)]"
    >
      <div className="flex flex-col gap-[12px]">
        <div className="flex gap-[8px] rounded-[8px] bg-white p-[4px] shadow-[inset_0_0_0_1px_#ebebeb]">
          {(["all", "saved"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={clsx(
                "flex h-[24px] flex-1 items-center justify-center rounded-[6px] px-[12px] py-[2px] text-[12px] leading-[20px] font-medium transition-colors",
                filter === f ? "bg-[#ebebeb] text-[#212121]" : "text-[#6f7173] hover:text-[#3b3b3b]",
              )}
            >
              {f === "all" ? "All" : "Saved"}
            </button>
          ))}
        </div>
      </div>

      <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto">
        {list.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-[16px] text-center">
            <span className="flex">
              <Bookmark className="h-[24px] w-[24px] text-[#c7c7c7]" strokeWidth={1.2} />
            </span>
            <div className="flex flex-col gap-[4px]">
              <p className="text-[14px] leading-[20px] font-semibold text-[#3b3b3b]">No saved version yet</p>
              <p className="mx-auto max-w-[150px] text-[12px] leading-[16px] font-normal tracking-[0.1px] text-[#939393]">
                Save to revisit, compare, or build on them later
              </p>
            </div>
          </div>
        ) : (
          groups.map((g, gi) => (
            <div key={`${g.day}-${gi}`} className="flex flex-col gap-[8px]">
              {g.showHeader && (
                <div className="flex items-center gap-[8px] pb-[2px] pt-[8px]">
                  <span className="text-[12px] leading-[20px] font-medium text-[#939393]">{g.day}</span>
                  <span className="h-px flex-1 bg-[#ebebeb]" />
                </div>
              )}
              <div className="flex flex-col gap-[12px]">
                {g.items.map((v) => (
                  <Row
                    key={v.version}
                    v={v}
                    selected={v.version === selected}
                    saved={saved.has(v.version)}
                    onSelect={() => onSelect(v.version)}
                    onToggleSave={() => onToggleSave(v.version)}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </nav>
  );
}
