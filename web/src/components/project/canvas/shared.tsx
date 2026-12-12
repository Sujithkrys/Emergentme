"use client";

import clsx from "clsx";
import { CircleCheck, Download } from "lucide-react";

export function ApprovedBadge() {
  return (
    <span className="flex items-center gap-[6.4px] text-[14.8px] font-semibold text-[#417041]">
      <CircleCheck className="h-[17.6px] w-[17.6px] fill-[#3d7a40] text-white" strokeWidth={2.4} />
      Approved
    </span>
  );
}

export function DownloadAllButton() {
  return (
    <button
      type="button"
      className="flex h-[27.2px] items-center gap-[5.6px] rounded-[6.4px] bg-[#f1f2f4] px-[9.6px] text-[14.8px] text-[#1f2329] transition hover:bg-[#e7e8eb]"
    >
      <Download className="h-[15.2px] w-[15.2px]" strokeWidth={1.8} />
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
    <div className={clsx("flex h-[28.8px] shrink-0 items-center justify-between", className)}>
      <div className="flex items-center gap-[8px] text-[#3b3b3b]">
        {icon}
        <span className="text-[16px] font-semibold tracking-[-0.005em]">{title}</span>
      </div>
      {right && <div className="flex items-center gap-[9.6px]">{right}</div>}
    </div>
  );
}
