"use client";

import { BRAND } from "@/config/brand";
import { PROMO_BADGE_GRADIENT } from "./data";

interface Props {
  onAction: () => void;
}

/** Small original badge: a tilted film ticket with a play mark (44x24 slot). */
function PromoBadge() {
  return (
    <span aria-hidden className="relative grid h-[24px] w-[44px] shrink-0 place-items-center">
      <span
        className="absolute inset-x-[2px] inset-y-[3px] -rotate-[7deg] rounded-[5px] shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
        style={{ background: PROMO_BADGE_GRADIENT }}
      >
        <span className="absolute inset-y-[3px] left-[3px] w-[2px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_2px,transparent_2px_4px)]" />
        <span className="absolute inset-y-[3px] right-[3px] w-[2px] rounded-full bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_2px,transparent_2px_4px)]" />
        <span className="absolute inset-0 flex items-center justify-center gap-[3px]">
          <svg width="7" height="8" viewBox="0 0 8 9" aria-hidden>
            <path d="M1 0.8 L7.2 4.5 L1 8.2 Z" fill="#fff" />
          </svg>
          <span className="text-[7px] font-extrabold uppercase leading-none tracking-[0.04em] text-white">Live</span>
        </span>
      </span>
    </span>
  );
}

/** Promo strip tucked under the prompt box. */
export default function PromoBanner({ onAction }: Props) {
  return (
    <section
      aria-label={BRAND.promo.title}
      className="relative z-0 mx-4 -mt-[15px] rounded-b-[16px] border-x border-b border-[#ebebeb] bg-white px-2 pb-2 pt-6"
    >
      <div className="flex items-center gap-2">
        <PromoBadge />
        <p className="m-0 min-w-0 flex-1 truncate text-[15px] font-[480] leading-6 text-[#3b3b3b]">
          <span className="text-[14px] font-semibold text-[#212121]">{BRAND.promo.title}</span>{" "}
          {BRAND.promo.body}
        </p>
        <button
          type="button"
          onClick={onAction}
          className="relative inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-[8px] bg-[linear-gradient(#ffffff_0%,#f5f5f5_100%)] px-[10px] py-[2px] text-[14px] font-[520] leading-4 text-[#212121] shadow-[inset_0_1px_0_#ffffff,0_0_0_0.5px_rgba(6,6,6,0.22),0_1px_2px_rgba(6,6,6,0.12)] transition-[filter,transform] duration-100 hover:brightness-[0.98] active:translate-y-px"
        >
          {BRAND.promo.cta}
        </button>
      </div>
    </section>
  );
}
