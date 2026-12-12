"use client";

import { useCallback, useRef, useState } from "react";
import clsx from "clsx";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useDismiss } from "./useDismiss";

interface PickerProject {
  id: string;
  name: string;
  dot: string;
}

const PROJECTS: PickerProject[] = [
  {
    id: "p1",
    name: "Sujith's Project",
    dot: "radial-gradient(circle at 30% 30%, #6be7fb 0%, #4cecd6 35%, #23f88a 75%, #1ee27a 100%)",
  },
  {
    id: "p2",
    name: "Lumen Coffee",
    dot: "radial-gradient(circle at 30% 30%, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
  },
  {
    id: "p3",
    name: "Studio Drafts",
    dot: "radial-gradient(circle at 30% 30%, #c4b5fd 0%, #8b5cf6 55%, #5b21b6 100%)",
  },
];

export function GradientDot({ background, size = 24 }: { background: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="block shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)]"
      style={{ background, width: size, height: size }}
    />
  );
}

export default function ProjectPicker() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(PROJECTS[0].id);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const active = PROJECTS.find((p) => p.id === activeId) ?? PROJECTS[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "flex h-[52px] items-center gap-[11px] rounded-full border border-[#e6e9eb] bg-[#fafafa] pl-[13px] pr-[20px] transition-colors",
          "hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3b3b3b]",
          open && "bg-white",
        )}
      >
        <GradientDot background={active.dot} />
        <span className="text-[18px] font-semibold tracking-[-0.005em] text-[#212121]">
          {active.name}
        </span>
        <ChevronDown
          className={clsx(
            "ml-[3px] h-[20px] w-[20px] text-[#8a8a8a] transition-transform duration-200",
            open && "rotate-180",
          )}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-1/2 top-[calc(100%+8px)] z-30 w-[260px] -translate-x-1/2 rounded-[16px] border border-[#e8e8e8] bg-white p-[6px] shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18),0_2px_6px_rgba(15,23,42,0.06)]"
        >
          <div className="px-[10px] pb-[4px] pt-[6px] text-[13px] font-medium text-[#6b6b6b]">
            Projects
          </div>
          {PROJECTS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={p.id === activeId}
              onClick={() => {
                setActiveId(p.id);
                setOpen(false);
              }}
              className={clsx(
                "flex h-[42px] w-full items-center gap-[10px] rounded-[10px] px-[10px] text-left text-[15px] text-[#222] transition-colors hover:bg-[#f3f3f3]",
                p.id === activeId && "bg-[#f3f3f3] font-medium",
              )}
            >
              <GradientDot background={p.dot} size={18} />
              <span className="flex-1 truncate">{p.name}</span>
              {p.id === activeId && <Check className="h-4 w-4 text-[#3b3b3b]" strokeWidth={2} />}
            </button>
          ))}
          <div className="my-[6px] h-px bg-[#eeeeee]" />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex h-[40px] w-full items-center gap-[10px] rounded-[10px] px-[10px] text-left text-[15px] text-[#444] transition-colors hover:bg-[#f3f3f3]"
          >
            <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-dashed border-[#bdbdbd]">
              <Plus className="h-3 w-3" strokeWidth={2} />
            </span>
            New project
          </button>
        </div>
      )}
    </div>
  );
}
