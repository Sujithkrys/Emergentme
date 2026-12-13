import { useEffect, type RefObject } from "react";

/**
 * Calls `onDismiss` on a pointer-down outside `ref` (and outside any `ignore` refs)
 * or when Escape is pressed.
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: () => void,
  ...ignore: RefObject<HTMLElement | null>[]
) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      if (ignore.some((r) => r.current?.contains(target))) return;
      onDismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
    // `ignore` refs are stable objects; spreading them into deps would re-bind every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, open, onDismiss]);
}
