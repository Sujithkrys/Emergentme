"use client";

import { useCallback, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { WORKSPACES } from "./data";
import { SolidTick } from "./icons";
import { useDismiss } from "./useDismiss";

function Avatar({ background, size }: { background: string; size: number }) {
  return (
    <span
      aria-hidden
      className="block shrink-0 overflow-hidden rounded-full"
      style={{ background, width: size, height: size }}
    />
  );
}

export default function ProjectPicker() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const ws = WORKSPACES[0];

  return (
    <div ref={ref} className="relative flex justify-center">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-[32px] border border-[#e6e9eb] bg-[#fafafa] p-[10px] backdrop-blur-[10px] transition-colors duration-200 hover:bg-[#f3f4f5]"
      >
        <Avatar background={ws.avatar} size={20} />
        <span className="max-w-[150px] truncate text-[15px] font-semibold leading-[20px] text-[#212121]">
          {ws.name}
        </span>
        {open ? (
          <ChevronUp className="h-5 w-5 text-[#212121]" strokeWidth={2} />
        ) : (
          <ChevronDown className="h-5 w-5 text-[#808080]" strokeWidth={1.5} />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-1/2 top-full z-50 mt-2 w-[320px] -translate-x-1/2 overflow-hidden rounded-[16px] border border-[#e6e9eb] bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_32px_-12px_rgba(0,0,0,0.06)]"
        >
          <div className="p-4 pb-[10px]">
            <div className="flex items-start gap-3">
              <Avatar background={ws.avatar} size={32} />
              <div className="min-w-0 flex-1 overflow-hidden">
                <h3 className="truncate text-[15px] font-semibold leading-[22.5px] text-[#2e3133]">{ws.name}</h3>
                <p className="whitespace-nowrap text-[13px] leading-[19.5px] text-[#8a9199]">
                  {ws.role} • {ws.members} member{ws.members === 1 ? "" : "s"}
                </p>
              </div>
              <div className="shrink-0 self-center text-[#00264d]">
                <SolidTick />
              </div>
            </div>
          </div>
          <div className="rounded-b-[10px] border-t border-[#e6e9eb] p-[6px]">
            <button
              type="button"
              role="menuitem"
              onClick={close}
              className="group flex w-full items-center justify-center gap-2 rounded-[10px] p-[6px] transition-colors duration-200 hover:bg-black/[0.04]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/[0.04]">
                <Plus className="h-4 w-4 text-[#5c6166]" strokeWidth={2} />
              </span>
              <span className="text-[15px] font-medium leading-6 tracking-[-0.2px] text-[#5c6166] group-hover:text-[#2e3133]">
                Create new project
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
