"use client";

import { BatteryIcon, CoinIcon } from "./icons";

interface Props {
  credits: number;
  onBuy: () => void;
}

/** Pale yellow strip under the composer: credit state + "Buy Credits". */
export default function CreditsBar({ credits, onBuy }: Props) {
  const empty = credits <= 0;

  return (
    <div className="flex w-full items-center justify-between overflow-hidden rounded-t-2xl border-x-[0.8px] border-t-[0.8px] border-black/[0.08] bg-[#fefce9] px-4 py-1.5 backdrop-blur-[20px]">
      <div className="flex min-w-0 items-center gap-1.5 text-black/60">
        <BatteryIcon className="size-4 shrink-0" />
        <span className="truncate text-[14px] font-[520] leading-6">
          {empty ? "Ran out of credits" : `${formatCredits(credits)} credits left`}
        </span>
      </div>
      <button
        type="button"
        onClick={onBuy}
        className="flex shrink-0 items-center gap-1.5 rounded-md text-[#524202] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#524202]"
      >
        <CoinIcon className="size-4" />
        <span className="text-[14px] font-[520] leading-6">Buy Credits</span>
      </button>
    </div>
  );
}

function formatCredits(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
