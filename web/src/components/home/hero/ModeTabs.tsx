"use client";

import clsx from "clsx";
import type { CreateMode } from "@/lib/types";
import { MODES } from "./modes";

interface Props {
  active: CreateMode;
  onChange: (mode: CreateMode) => void;
}

const DARK = "#3b3b3b";
const FLARE = 9.6;

/** Concave "foot" that blends the active tab into the prompt box border. */
function Flare({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute bottom-0"
      style={{
        width: FLARE,
        height: FLARE,
        [side]: -FLARE,
        background: `radial-gradient(circle at ${side === "left" ? "0 0" : "100% 0"}, transparent ${FLARE - 0.5}px, ${DARK} ${FLARE}px)`,
      }}
    />
  );
}

export default function ModeTabs({ active, onChange }: Props) {
  return (
    <div role="tablist" aria-label="What do you want to make?" className="flex justify-center gap-[7.2px]">
      {MODES.map((m) => {
        const isActive = m.id === active;
        const Icon = m.icon;
        return (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(m.id)}
            className={clsx(
              "relative flex h-[36.8px] min-w-0 max-w-[140.8px] flex-1 items-center whitespace-nowrap justify-center gap-[7.2px] rounded-t-[11.2px] text-[14.4px] tracking-[-0.01em] transition-colors duration-150",
              isActive
                ? "z-10 font-semibold text-white"
                : "bg-white/90 font-medium text-[#262626] hover:bg-white hover:text-black",
            )}
            style={isActive ? { background: DARK } : undefined}
          >
            {isActive && (
              <>
                <Flare side="left" />
                <Flare side="right" />
              </>
            )}
            <Icon className="h-[17.6px] w-[17.6px]" strokeWidth={2} />
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
