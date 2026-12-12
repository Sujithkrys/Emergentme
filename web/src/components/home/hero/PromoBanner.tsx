"use client";

import { BRAND } from "@/config/brand";

interface Props {
  onAction: () => void;
}

/** Small original badge: a tilted film ticket with a play mark. */
function PromoBadge() {
  return (
    <span aria-hidden className="relative block h-[24px] w-[41.6px] shrink-0">
      <span className="absolute inset-x-[1.6px] inset-y-[2.4px] -rotate-[7deg] rounded-[4.8px] bg-[linear-gradient(120deg,#0f3d3a_0%,#13795b_55%,#5eead4_100%)] shadow-[0_1px_1.6px_rgba(0,0,0,0.25)]">
        <span className="absolute inset-y-[2.4px] left-[2.4px] w-[2.4px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_1.6px,transparent_1.6px_3.2px)]" />
        <span className="absolute inset-y-[2.4px] right-[2.4px] w-[2.4px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_1.6px,transparent_1.6px_3.2px)]" />
        <span className="absolute inset-0 flex items-center justify-center gap-[2.4px]">
          <svg width="6.4" height="7.2" viewBox="0 0 8 9">
            <path d="M1 0.8 L7.2 4.5 L1 8.2 Z" fill="#fff" />
          </svg>
          <span className="text-[6.4px] font-extrabold uppercase leading-none tracking-[0.04em] text-white">
            Live
          </span>
        </span>
      </span>
    </span>
  );
}

export default function PromoBanner({ onAction }: Props) {
  return (
    <div className="mx-[16px] flex h-[44.8px] items-center gap-[8px] rounded-b-[11.2px] border border-t-0 border-[#ebebeb] bg-white pl-[9.6px] pr-[8px]">
      <PromoBadge />
      <p className="min-w-0 flex-1 truncate text-[14.4px] tracking-[-0.01em] text-[#2a2a2a]">
        <span className="font-semibold text-[#1a1a1a]">{BRAND.promo.title}</span>{" "}
        {BRAND.promo.body}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="flex h-[28.8px] items-center rounded-[6.4px] border border-[#d9d9d9] bg-[linear-gradient(180deg,#ffffff_0%,#f6f6f6_100%)] px-[10.4px] text-[14.4px] font-medium text-[#1f1f1f] shadow-[0_1px_1.6px_rgba(0,0,0,0.12)] transition-colors hover:bg-[linear-gradient(180deg,#fafafa_0%,#efefef_100%)] active:translate-y-px"
      >
        {BRAND.promo.cta}
      </button>
    </div>
  );
}
