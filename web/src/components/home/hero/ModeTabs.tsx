"use client";

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { CreateMode } from "@/lib/types";
import { MODES } from "./modes";

interface Props {
  active: CreateMode;
  onChange: (mode: CreateMode) => void;
}

const DARK = "#3b3b3b";
/** Width of the concave foot on each side of the active tab. */
const FOOT = 12;

/** Dark tab shape with concave feet that flow into the prompt box border. */
function TabShape({ width }: { width: number }) {
  const w = width + FOOT * 2;
  const d = [
    `M0 36`,
    `A12 12 0 0 0 12 24`,
    `V8`,
    `A8 8 0 0 1 20 0`,
    `H${w - 20}`,
    `A8 8 0 0 1 ${w - 12} 8`,
    `V24`,
    `A12 12 0 0 0 ${w} 36`,
    `L${w - 12} 37`,
    `H12`,
    `Z`,
  ].join(" ");
  return (
    <svg
      aria-hidden
      width={w}
      height={38}
      viewBox={`0 0 ${w} 38`}
      preserveAspectRatio="none"
      className="absolute top-0"
      style={{ left: -FOOT, color: DARK }}
      fill="currentColor"
    >
      <path d={d} />
    </svg>
  );
}

export default function ModeTabs({ active, onChange }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [rects, setRects] = useState<{ left: number; width: number }[] | null>(null);

  // Track tab geometry so the dark indicator can slide between tabs.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const ro = new ResizeObserver(() => {
      setRects(tabRefs.current.map((el) => ({ left: el?.offsetLeft ?? 0, width: el?.offsetWidth ?? 0 })));
    });
    ro.observe(row);
    tabRefs.current.forEach((el) => el && ro.observe(el));
    return () => ro.disconnect();
  }, []);

  const activeIndex = MODES.findIndex((m) => m.id === active);
  const rect = rects?.[activeIndex];

  return (
    <div
      ref={rowRef}
      role="tablist"
      aria-label="What do you want to make?"
      className="relative isolate z-[2] flex w-full select-none flex-row gap-[6px] px-[23px]"
    >
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 top-0 z-10 transition-[transform,width] duration-300 ease-out"
          style={{ left: 0, width: rect.width, transform: `translateX(${rect.left}px)` }}
        >
          <TabShape width={rect.width} />
        </div>
      )}
      {MODES.map((m, i) => {
        const isActive = m.id === active;
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(m.id)}
            className={clsx(
              "group relative flex h-[36px] min-w-0 shrink grow-0 basis-[140px] items-center justify-center gap-2 px-3 text-[14px] font-medium outline-none",
              isActive && "min-w-fit",
            )}
          >
            <span
              className={clsx(
                "absolute inset-0 z-0 rounded-t-[12px] bg-white transition-[opacity,top] duration-500",
                !isActive && "group-hover:-top-[3px] group-hover:opacity-80",
                // Fallback before the indicator is measured (first paint).
                isActive && !rect && "bg-[#3b3b3b]",
              )}
            />
            <span
              className={clsx(
                "relative z-20 flex max-w-full items-center gap-[6px] transition-[color,opacity,transform] duration-500 [&>svg]:shrink-0",
                isActive
                  ? "text-white"
                  : "text-[#333333] group-hover:-translate-y-[2px] group-hover:opacity-80",
              )}
            >
              <Icon size={20} />
              <span className={clsx("leading-5", isActive ? "shrink-0 whitespace-nowrap" : "truncate")}>
                {m.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
