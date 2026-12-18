"use client";

import { useSyncExternalStore } from "react";

/** Phone-sized screens: below Tailwind's `md` breakpoint (768px). */
export const MOBILE_QUERY = "(max-width: 767.98px)";

/**
 * True while the CSS media query matches. The server render (and the first client render) assume
 * a desktop screen, then it switches after hydration, so markup stays stable between the two.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below Tailwind's `lg` (1024px): too narrow for the chat and the canvas side by side. */
export const SINGLE_PANE_QUERY = "(max-width: 1023.98px)";

/** Layout switches that CSS alone can't express (different component trees on phones). */
export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}
