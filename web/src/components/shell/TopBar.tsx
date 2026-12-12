"use client";

import clsx from "clsx";
import { LayoutGrid, Monitor, Plus, X } from "lucide-react";
import type { AppTab } from "@/lib/types";
import { BRAND } from "@/config/brand";

interface Props {
  tabs: AppTab[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNewTab: () => void;
}

function CoinIcon({ className }: { className?: string }) {
  return (
    <span
      className={clsx(
        "flex h-5 w-5 items-center justify-center rounded-full bg-[#2b2b2b] text-[#fde68a]",
        className,
      )}
      aria-hidden
    >
      <svg width="10" height="10" viewBox="0 0 10 10">
        <path d="M5 0.8 L6.1 3.9 L9.2 5 L6.1 6.1 L5 9.2 L3.9 6.1 L0.8 5 L3.9 3.9 Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export { CoinIcon };

export default function TopBar({ tabs, activeId, onSelect, onClose, onNewTab }: Props) {
  const inProject = tabs.find((t) => t.id === activeId)?.kind === "project";

  return (
    <header
      className={clsx(
        "relative flex h-[70px] shrink-0 items-end justify-between pl-[10px] pr-[10px]",
        inProject ? "bg-sky-chrome" : "bg-chrome",
      )}
    >
      {/* left: product switcher + tabs */}
      <div className="flex h-full items-end gap-[14px]">
        <div className="mb-[10px] flex h-[40px] items-center gap-1 rounded-[10px] bg-[#9ca3af]/70 p-[4px] shadow-inner">
          <button
            type="button"
            className="flex h-full items-center gap-2 rounded-[8px] bg-white px-[22px] text-[15px] font-semibold text-[#1e3a8a] shadow-sm"
          >
            <Monitor className="h-[18px] w-[18px]" strokeWidth={2.4} />
            App builder
          </button>
          <button
            type="button"
            aria-label={`${BRAND.name} assistant`}
            className="flex h-full w-[48px] items-center justify-center rounded-[8px] text-white"
          >
            <span className="flex h-[22px] w-[26px] items-center justify-center rounded-[7px] border-2 border-white">
              <span className="flex gap-[3px]">
                <span className="h-[6px] w-[3px] rounded bg-white" />
                <span className="h-[6px] w-[3px] rounded bg-white" />
              </span>
            </span>
          </button>
        </div>

        <nav className="flex h-[52px] items-end">
          {tabs.map((tab) => {
            const active = tab.id === activeId;
            return (
              <div
                key={tab.id}
                className={clsx(
                  "group relative flex h-[52px] cursor-pointer items-center gap-2 rounded-t-[12px] px-[18px] text-[15px] font-medium",
                  active ? "bg-white text-foreground" : "text-[#1f2937]/85 hover:bg-white/30",
                )}
                onClick={() => onSelect(tab.id)}
              >
                {tab.kind === "home" ? (
                  <LayoutGrid className="h-[17px] w-[17px] fill-current" strokeWidth={0} />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                )}
                <span className="max-w-[200px] truncate">{tab.title}</span>
                {tab.kind === "project" && (
                  <button
                    type="button"
                    aria-label={`Close ${tab.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose(tab.id);
                    }}
                    className="ml-4 rounded p-0.5 text-gray-500 hover:bg-gray-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
          {inProject && (
            <button
              type="button"
              aria-label="New tab"
              onClick={onNewTab}
              className="mb-[10px] ml-2 flex h-8 w-8 items-center justify-center rounded-md text-[#1f2937] hover:bg-white/30"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </nav>
      </div>

      {/* right: credits + avatar */}
      <div className="mb-[14px] flex items-center gap-[10px]">
        <button
          type="button"
          className="flex h-[38px] items-center gap-2 rounded-full bg-credit px-[12px] text-[16px] font-semibold text-[#1f2937] shadow-[0_1px_0_rgba(0,0,0,0.05),inset_0_0_0_1px_rgba(0,0,0,0.04)] transition hover:brightness-95"
        >
          <CoinIcon />
          Buy Credits
        </button>
        <button
          type="button"
          aria-label="Account"
          className="h-[40px] w-[40px] overflow-hidden rounded-full bg-[conic-gradient(from_200deg,#f97316,#facc15,#38bdf8,#1d4ed8,#f97316)] ring-2 ring-white/70"
        />
      </div>
    </header>
  );
}
