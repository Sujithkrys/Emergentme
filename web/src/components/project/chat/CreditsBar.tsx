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
    <div className="flex h-[35.2px] items-center justify-between rounded-t-[9.6px] border border-b-0 border-[#eae8d7] bg-[#fefce9] pl-[15.2px] pr-[16px] text-[14px]">
      <div className="flex items-center gap-[6.4px] text-[#66655d]">
        <BatteryIcon className="h-[15.2px] w-[15.2px] text-[#66655d]" strokeWidth={1.6} />
        <span>{empty ? "Ran out of credits" : `${credits} credits left`}</span>
      </div>
      <button
        type="button"
        className="flex items-center gap-[7.2px] font-medium text-[#524202] transition-opacity hover:opacity-80"
      >
        <CoinIcon className="h-[14.4px] w-[14.4px] !bg-[#524202] !text-[#fefce9]" />
        Buy Credits
      </button>
    </div>
  );
}
