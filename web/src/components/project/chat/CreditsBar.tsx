"use client";

import { Battery, BatteryMedium } from "lucide-react";
import { CoinIcon } from "@/components/shell/TopBar";

interface Props {
  credits: number;
}

export default function CreditsBar({ credits }: Props) {
  const empty = credits <= 0;
  const BatteryIcon = empty ? Battery : BatteryMedium;

  return (
    <div className="flex h-[44px] items-center justify-between rounded-t-[12px] border border-b-0 border-[#eae8d7] bg-[#fefce9] pl-[19px] pr-[20px] text-[17.5px]">
      <div className="flex items-center gap-[8px] text-[#66655d]">
        <BatteryIcon className="h-[19px] w-[19px] text-[#66655d]" strokeWidth={1.6} />
        <span>{empty ? "Ran out of credits" : `${credits} credits left`}</span>
      </div>
      <button
        type="button"
        className="flex items-center gap-[9px] font-medium text-[#524202] transition-opacity hover:opacity-80"
      >
        <CoinIcon className="h-[18px] w-[18px] !bg-[#524202] !text-[#fefce9]" />
        Buy Credits
      </button>
    </div>
  );
}
