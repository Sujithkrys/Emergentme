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
      className="pointer-events-auto flex h-12 max-w-full items-center overflow-x-auto rounded-[11.2px] border border-[#ebebeb] bg-[#f5f5f5] p-1 shadow-[0_4.8px_12.8px_-1.6px_rgba(0,0,0,0.10),0_1px_2.4px_rgba(0,0,0,0.10)] no-scrollbar"
    >
      <button
        type="button"
        onClick={onToggleSaved}
        aria-pressed={savedActive}
        aria-label="Saved templates"
        title="Saved templates"
        className={clsx(
          "relative ml-[4px] flex h-10 w-10 shrink-0 items-center justify-center rounded-[7.2px] transition",
          savedActive ? "bg-black text-white" : "text-zinc-600 hover:bg-black/[0.05] hover:text-zinc-900",
        )}
      >
        <Bookmark size={15.2} strokeWidth={1.9} className={clsx(savedActive && "fill-white")} />
        {savedCount > 0 && !savedActive && (
          <span className="absolute right-[5.6px] top-[5.6px] h-[5.6px] w-[5.6px] rounded-full bg-accent ring-2 ring-[#f5f5f5]" />
        )}
      </button>

      <span aria-hidden className="mx-[8px] h-6 w-px shrink-0 bg-zinc-200" />

      {categories.map((c) => {
        const active = !savedActive && c.id === activeId;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c.id)}
            aria-current={active ? "true" : undefined}
            className={clsx(
              "h-10 shrink-0 whitespace-nowrap rounded-[7.2px] px-[11.2px] text-[14.4px] leading-none transition-colors duration-200",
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
