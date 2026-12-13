"use client";

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { TemplateCategory } from "@/lib/types";
import { BookmarkIcon } from "./icons";

interface Props {
  categories: { id: TemplateCategory; label: string }[];
  /** Highlighted category (ignored while the saved view is open) */
  activeId: TemplateCategory;
  savedActive: boolean;
  onSelect: (id: TemplateCategory) => void;
  onToggleSaved: () => void;
}

/**
 * Grey pill bar: bookmark filter, divider, category pills. The black active
 * pill is a single element that slides to the selected button.
 */
export default function CategoryBar({
  categories,
  activeId,
  savedActive,
  onSelect,
  onToggleSaved,
}: Props) {
  const barRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const activeKey = savedActive ? "saved" : activeId;

  useLayoutEffect(() => {
    const measure = () => {
      const bar = barRef.current;
      const btn = bar?.querySelector<HTMLButtonElement>(`[data-key="${activeKey}"]`);
      if (!bar || !btn) return;
      setPill({ x: btn.offsetLeft, w: btn.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeKey]);

  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label="Template categories"
      className="no-scrollbar pointer-events-auto relative flex max-w-full items-center overflow-x-auto rounded-[12px] bg-[#f5f5f5] p-[4px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04),0_6px_18px_-8px_rgba(0,0,0,0.35)]"
    >
      {pill && (
        <i
          aria-hidden
          className="pointer-events-none absolute left-0 top-[4px] z-0 h-[32px] rounded-[8px] border-[0.8px] border-[#1c1c1c] bg-[linear-gradient(#1c1c1c,#060606)] shadow-[0_2px_2px_rgba(0,0,0,0.05)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
        />
      )}

      <button
        data-key="saved"
        type="button"
        role="tab"
        aria-selected={savedActive}
        aria-label="Saved"
        title="Saved"
        onClick={onToggleSaved}
        className={clsx(
          "relative z-[1] flex h-[28px] w-[40px] shrink-0 items-center justify-center rounded-[8px] transition-colors duration-200",
          savedActive ? "text-[#fafafa]" : "text-[#6f7173] hover:bg-black/[0.04] hover:text-[#1c1c1c]",
        )}
      >
        <BookmarkIcon size={16} />
      </button>

      <span aria-hidden className="mx-[6px] h-[16px] w-px shrink-0 bg-black/[0.1]" />

      {categories.map((c) => {
        const active = !savedActive && c.id === activeId;
        return (
          <button
            key={c.id}
            data-key={c.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(c.id)}
            className={clsx(
              "relative z-[1] flex h-[32px] shrink-0 items-center whitespace-nowrap rounded-[8px] px-[12px] py-[6px] text-[14.07px] font-medium leading-[20px] transition-colors duration-200",
              active ? "text-[#fafafa]" : "text-[#6f7173] hover:bg-black/[0.04] hover:text-[#1c1c1c]",
            )}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
