"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

interface Props {
  label: string;
  children: ReactNode;
  /** Horizontal anchoring of the bubble under the trigger */
  align?: "center" | "start";
  className?: string;
}

/** Small dark tooltip shown under its trigger after a short hover delay. */
export default function Tooltip({ label, children, align = "center", className }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), 250);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      className={clsx("relative inline-flex", className)}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onMouseDown={hide}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className={clsx(
            "pointer-events-none absolute top-[calc(100%+7px)] z-50 whitespace-nowrap rounded-lg bg-[#060606] px-2 py-1.5 text-[12px] font-normal leading-4 text-white/95 shadow-[0_4px_12px_rgba(0,0,0,0.15)]",
            align === "center" ? "left-1/2 -translate-x-1/2" : "-left-[16px]",
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}
