"use client";

import { memo } from "react";
import clsx from "clsx";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Template } from "@/lib/types";
import { BookmarkIcon, RemixIcon } from "./icons";
import { SHAPE_ASPECT, type TileShape } from "./data";

interface Props {
  template: Template;
  shape: TileShape;
  saved: boolean;
  onToggleSave: (id: string) => void;
  onUse: (template: Template) => void;
  /** Fixed card height (px) instead of growing inside a justified row */
  fixedHeight?: number;
}

const REVEAL =
  "opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100";

/**
 * One gallery card. Inside a justified row it grows in proportion to its
 * aspect ratio, so every card in the row ends up the same height.
 * Hover reveals: bookmark (top-left), blue "Try now" (top-right), title caption.
 */
function TemplateTile({ template, shape, saved, onToggleSave, onUse, fixedHeight }: Props) {
  const aspect = SHAPE_ASPECT[shape];

  return (
    <article
      className="group relative min-w-0 rounded-[8px]"
      style={
        fixedHeight
          ? { flex: "none", width: aspect * fixedHeight, height: fixedHeight }
          : { flex: `${aspect} 1 0%`, aspectRatio: aspect }
      }
    >
      {/* Layered shadows: resting + hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[8px] opacity-[0.12] shadow-[0_2px_4px_rgba(18,16,12,0.06),0_14px_28px_-6px_rgba(18,16,12,0.16),0_38px_60px_-24px_rgba(18,16,12,0.22)]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[8px] opacity-[0.88] shadow-[0_1px_2px_rgba(18,16,12,0.04),0_6px_16px_-8px_rgba(18,16,12,0.08)]"
      />

      <div className="absolute inset-0 overflow-hidden rounded-[8px] bg-[#e9e6e0]">
        <div className="absolute inset-0">
          <MediaPlaceholder
            media={template.media}
            labelSize={shape === "p" ? "md" : "lg"}
            className="h-full w-full"
          />
        </div>

        {/* Whole card opens the template preview (mock: same as Try now) */}
        <button
          type="button"
          aria-label={`Play ${template.title}`}
          onClick={() => onUse(template)}
          className="absolute inset-0 cursor-pointer rounded-[8px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
        />

        {/* Caption */}
        <span
          className={clsx(
            "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-px bg-[linear-gradient(to_top,rgba(10,10,10,0.62),rgba(10,10,10,0.28)_55%,rgba(0,0,0,0))] px-[14px] pb-[12px] pt-[36px]",
            REVEAL,
          )}
        >
          <b className="truncate text-[14px] font-medium leading-[20px] tracking-[-0.14px] text-white">
            {template.title}
          </b>
        </span>

        {/* Actions */}
        <span className="pointer-events-none absolute inset-x-[8px] top-[8px] flex items-start justify-between gap-[8px]">
          <button
            type="button"
            aria-label={saved ? `Unsave ${template.title}` : `Save ${template.title}`}
            aria-pressed={saved}
            onClick={() => onToggleSave(template.id)}
            className={clsx(
              "pointer-events-auto flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[8px] border-[0.8px] border-white/[0.12] bg-black/50 text-white backdrop-blur-[8px] backdrop-saturate-[1.2] transition-[opacity,background-color] duration-200 hover:bg-black/65 active:translate-y-px",
              saved ? "opacity-100" : REVEAL,
            )}
          >
            <BookmarkIcon size={16} filled={saved} />
          </button>
          <button
            type="button"
            aria-label={`Try ${template.title} now`}
            onClick={() => onUse(template)}
            className={clsx(
              "pointer-events-auto inline-flex h-[32px] shrink-0 items-center gap-[4px] rounded-[8px] bg-[#006be8] px-[12px] py-[4px] text-[16px] font-normal leading-[24px] text-white shadow-[inset_0_1px_4px_rgba(255,255,255,0.45),inset_0_-2px_2px_-1px_rgba(0,20,70,0.35)] active:translate-y-px",
              REVEAL,
            )}
          >
            <RemixIcon size={16} />
            Try now
          </button>
        </span>
      </div>
    </article>
  );
}

export default memo(TemplateTile);
