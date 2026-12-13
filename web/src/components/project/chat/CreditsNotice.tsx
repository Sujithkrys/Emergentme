"use client";

import { BRAND } from "@/config/brand";
import { CoinIcon } from "./icons";

/** End-of-run notice when the account has no credits left. */
export default function CreditsNotice({ credits, onBuy }: { credits: number; onBuy: () => void }) {
  return (
    <div className="mt-1 flex w-full flex-col items-stretch gap-3">
      <p className="text-sm leading-6 text-[#3b3b3b]">
        It looks like you&apos;ve run out of credits. No worries! To keep working on this video, add more
        credits to your account and your {BRAND.agentName.toLowerCase()} will pick up right where it stopped.
      </p>
      <div className="flex w-full items-center justify-center gap-1.5 overflow-hidden rounded-2xl border-[0.8px] border-[#eff1f2] bg-[#f6f9fc] p-3">
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/[0.06] text-[#3a3a3a]">
            <CoinIcon className="size-5" />
          </span>
          <p className="min-w-0 flex-1 break-words text-[14px] font-medium leading-5 text-[#84878a]">
            {Math.max(0, credits).toFixed(2)} credits remaining
          </p>
        </div>
        <button
          type="button"
          onClick={onBuy}
          className="relative flex shrink-0 items-center justify-center gap-1 rounded-lg bg-[#fff394] px-3 py-1 text-[14px] font-semibold leading-6 text-[#1b180f] shadow-[inset_0_-2px_2px_0_rgba(0,0,0,0.2),inset_0_2px_4px_0_rgba(255,255,255,0.4)] transition-opacity hover:opacity-90"
        >
          Buy Credits
        </button>
      </div>
    </div>
  );
}
