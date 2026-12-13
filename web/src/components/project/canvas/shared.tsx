"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Download } from "lucide-react";
import { ApprovedIcon } from "./icons";

/* ------------------------------------------------------------------ toasts */

const ToastContext = createContext<(message: string) => void>(() => {});

/** Lightweight toast used for mocked actions (download, share, upscale...). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), message });
    timer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {toast &&
        createPortal(
        <div
          key={toast.id}
          role="status"
          className="pointer-events-none fixed bottom-[28px] left-1/2 z-[1001] -translate-x-1/2 rounded-[10px] bg-[#1c1c1c] px-[14px] py-[8px] text-[13px] leading-[20px] font-[480] text-[#ebebeb] shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
        >
          {toast.message}
        </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* --------------------------------------------------------- section pieces */

export function ApprovedBadge() {
  return (
    <span className="flex shrink-0 items-center gap-[6px] text-[#417041]">
      <ApprovedIcon className="h-[20px] w-[20px]" />
      <span className="text-[14px] leading-[24px] font-semibold">Approved</span>
    </span>
  );
}

export function DownloadAllButton() {
  const notify = useToast();
  return (
    <button
      type="button"
      onClick={() => notify("Preparing your download…")}
      className="inline-flex h-[28px] items-center gap-[4px] rounded-[8px] bg-black/[0.06] px-[10px] py-[2px] text-[16px] leading-[24px] font-normal text-black/85 transition hover:brightness-110 active:translate-y-px"
    >
      <Download className="h-[16px] w-[16px]" strokeWidth={1.6} />
      Download all
    </button>
  );
}

interface SectionHeadingProps {
  icon: React.ReactNode;
  title: string;
  right?: React.ReactNode;
  className?: string;
}

/** Heading row used by Script, Frames and Scenes ("px-4 pt-4", 32px tall row). */
export function SectionHeading({ icon, title, right, className }: SectionHeadingProps) {
  return (
    <div className={clsx("shrink-0 px-[16px] pt-[16px]", className)}>
      <div className="flex min-h-[32px] w-full items-center justify-between gap-[8px]">
        <h2 className="flex items-center gap-[4px] text-[16px] leading-[24px] font-semibold tracking-[-0.16px] text-[#3b3b3b]">
          <span className="flex h-[24px] w-[24px] shrink-0 items-center justify-center">{icon}</span>
          {title}
        </h2>
        {right && <div className="flex items-center gap-[8px]">{right}</div>}
      </div>
    </div>
  );
}

/** Raised white button style used for the quality and polish controls. */
export const RAISED_BUTTON =
  "bg-[linear-gradient(#ffffff,#f5f5f5)] shadow-[inset_0_1px_0_#fff,0_0_0_0.5px_rgba(0,0,0,0.22),0_1px_0_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)] hover:brightness-[1.03] active:translate-y-px";

/* ---------------------------------------------------------------- tooltip */

type Side = "bottom" | "right";

interface FloatingTipProps {
  anchor: HTMLElement | null;
  side?: Side;
  gap?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Tooltip rendered in a portal with fixed positioning, so it can escape clipped / scrolling
 * containers. Positioned centered under (or to the right of) the anchor element.
 */
export function FloatingTip({ anchor, side = "bottom", gap = 7, className, children }: FloatingTipProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!anchor || !el) return;
    const a = anchor.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    if (side === "bottom") {
      const left = Math.min(Math.max(8, a.left + a.width / 2 - t.width / 2), window.innerWidth - t.width - 8);
      el.style.left = `${left}px`;
      el.style.top = `${a.bottom + gap}px`;
    } else {
      el.style.left = `${a.right + gap}px`;
      el.style.top = `${a.top + a.height / 2 - t.height / 2}px`;
    }
    el.style.visibility = "visible";
  }, [anchor, side, gap]);

  if (!anchor || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      style={{ left: 0, top: 0, visibility: "hidden" }}
      className={clsx("pointer-events-none fixed z-[1000]", className)}
    >
      {children}
    </div>,
    document.body,
  );
}

/** Close a popover on outside mousedown / Escape. */
export function useDismiss(open: boolean, ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, ref, onClose]);
}
