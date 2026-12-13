"use client";

import { useLayoutEffect, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

interface Props {
  /** Element the floating content is positioned against */
  anchor: RefObject<HTMLElement | null>;
  /** Ref attached to the floating wrapper (for outside-click checks) */
  contentRef: RefObject<HTMLDivElement | null>;
  placement: "above" | "below";
  /** Gap between anchor and content, px */
  gap: number;
  /** Horizontal offset from the anchor's left edge, px */
  dx?: number;
  children: ReactNode;
}

/**
 * Renders children in a fixed-position layer on <body>, aligned to `anchor`, so popovers
 * float above the app chrome (like a native menu) and follow the anchor on scroll/resize.
 */
export default function AnchoredPortal({ anchor, contentRef, placement, gap, dx = 0, children }: Props) {
  const [box, setBox] = useState<{ left: number; top: number; bottom: number } | null>(null);

  useLayoutEffect(() => {
    let frame = 0;
    const measure = () => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBox({ left: r.left + dx, top: r.bottom + gap, bottom: window.innerHeight - r.top + gap });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [anchor, gap, dx]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={contentRef}
      className="fixed z-[20000]"
      style={
        box
          ? placement === "above"
            ? { left: box.left, bottom: box.bottom }
            : { left: box.left, top: box.top }
          : { left: -9999, top: 0, visibility: "hidden" }
      }
    >
      {children}
    </div>,
    document.body,
  );
}
