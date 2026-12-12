"use client";

import { BRAND } from "@/config/brand";

interface Props {
  onAction: () => void;
}

/** Small original badge: a tilted film ticket with a play mark. */
function PromoBadge() {
  return (
    <span aria-hidden className="relative block h-[30px] w-[52px] shrink-0">
      <span className="absolute inset-x-[2px] inset-y-[3px] -rotate-[7deg] rounded-[6px] bg-[linear-gradient(120deg,#0f3d3a_0%,#13795b_55%,#5eead4_100%)] shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
        <span className="absolute inset-y-[3px] left-[3px] w-[3px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_2px,transparent_2px_4px)]" />
        <span className="absolute inset-y-[3px] right-[3px] w-[3px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_2px,transparent_2px_4px)]" />
        <span className="absolute inset-0 flex items-center justify-center gap-[3px]">
          <svg width="8" height="9" viewBox="0 0 8 9">
            <path d="M1 0.8 L7.2 4.5 L1 8.2 Z" fill="#fff" />
          </svg>
          <span className="text-[8px] font-extrabold uppercase leading-none tracking-[0.04em] text-white">
            Live
          </span>
        </span>
      </span>
    </span>
  );
}

export default function PromoBanner({ onAction }: Props) {
  return (
    <div className="mx-[20px] flex h-[56px] items-center gap-[10px] rounded-b-[14px] border border-t-0 border-[#ebebeb] bg-white pl-[12px] pr-[10px]">
      <PromoBadge />
      <p className="min-w-0 flex-1 truncate text-[18px] tracking-[-0.01em] text-[#2a2a2a]">
        <span className="font-semibold text-[#1a1a1a]">{BRAND.promo.title}</span>{" "}
        {BRAND.promo.body}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="flex h-[36px] items-center rounded-[8px] border border-[#d9d9d9] bg-[linear-gradient(180deg,#ffffff_0%,#f6f6f6_100%)] px-[13px] text-[18px] font-medium text-[#1f1f1f] shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-colors hover:bg-[linear-gradient(180deg,#fafafa_0%,#efefef_100%)] active:translate-y-px"
      >
        {BRAND.promo.cta}
      </button>
    </div>
  );
}
