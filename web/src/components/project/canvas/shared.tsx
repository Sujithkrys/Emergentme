"use client";

import clsx from "clsx";
import { CircleCheck, Download } from "lucide-react";

export function ApprovedBadge() {
  return (
    <span className="flex items-center gap-[8px] text-[18.5px] font-semibold text-[#417041]">
      <CircleCheck className="h-[22px] w-[22px] fill-[#3d7a40] text-white" strokeWidth={2.4} />
      Approved
    </span>
  );
}

export function DownloadAllButton() {
  return (
    <button
      type="button"
      className="flex h-[34px] items-center gap-[7px] rounded-[8px] bg-[#f1f2f4] px-[12px] text-[18.5px] text-[#1f2329] transition hover:bg-[#e7e8eb]"
    >
      <Download className="h-[19px] w-[19px]" strokeWidth={1.8} />
      Download all
    </button>
  );
}

interface SectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  right?: React.ReactNode;
  className?: string;
}

export function SectionHeader({ icon, title, right, className }: SectionHeaderProps) {
  return (
    <div className={clsx("flex h-[36px] shrink-0 items-center justify-between", className)}>
      <div className="flex items-center gap-[10px] text-[#3b3b3b]">
        {icon}
        <span className="text-[20px] font-semibold tracking-[-0.005em]">{title}</span>
      </div>
      {right && <div className="flex items-center gap-[12px]">{right}</div>}
    </div>
  );
}
