"use client";

import clsx from "clsx";
import { Bookmark } from "lucide-react";
import type { TemplateCategory } from "@/lib/types";

interface Props {
  categories: { id: TemplateCategory; label: string }[];
  /** Highlighted category, or null when the saved view is open */
  activeId: TemplateCategory | null;
  savedActive: boolean;
  savedCount: number;
  onSelect: (id: TemplateCategory) => void;
  onToggleSaved: () => void;
}

/** Floating grey pill bar: saved toggle, divider, then category pills. */
export default function CategoryBar({
  categories,
  activeId,
  savedActive,
  savedCount,
  onSelect,
  onToggleSaved,
}: Props) {
  return (
    <nav
      aria-label="Template categories"
      className="pointer-events-auto flex h-12 max-w-full items-center overflow-x-auto rounded-[14px] border border-[#ebebeb] bg-[#f5f5f5] p-1 shadow-[0_6px_16px_-2px_rgba(0,0,0,0.10),0_1px_3px_rgba(0,0,0,0.10)] no-scrollbar"
    >
      <button
        type="button"
        onClick={onToggleSaved}
        aria-pressed={savedActive}
        aria-label="Saved templates"
        title="Saved templates"
        className={clsx(
          "relative ml-[5px] flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] transition",
          savedActive ? "bg-black text-white" : "text-zinc-600 hover:bg-black/[0.05] hover:text-zinc-900",
        )}
      >
        <Bookmark size={19} strokeWidth={1.9} className={clsx(savedActive && "fill-white")} />
        {savedCount > 0 && !savedActive && (
          <span className="absolute right-[7px] top-[7px] h-[7px] w-[7px] rounded-full bg-accent ring-2 ring-[#f5f5f5]" />
        )}
      </button>

      <span aria-hidden className="mx-[10px] h-6 w-px shrink-0 bg-zinc-200" />

      {categories.map((c) => {
        const active = !savedActive && c.id === activeId;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c.id)}
            aria-current={active ? "true" : undefined}
            className={clsx(
              "h-10 shrink-0 whitespace-nowrap rounded-[9px] px-[14px] text-[18px] leading-none transition-colors duration-200",
              active
                ? "bg-black font-medium text-white"
                : "text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900",
            )}
          >
            {/* Invisible medium-weight copy reserves width so the bar never shifts */}
            <span
              data-label={c.label}
              className="grid after:invisible after:col-start-1 after:row-start-1 after:h-0 after:font-medium after:content-[attr(data-label)]"
            >
              <span className="col-start-1 row-start-1">{c.label}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
