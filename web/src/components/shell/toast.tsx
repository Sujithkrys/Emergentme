"use client";

import { useEffect, useRef, useState } from "react";

/** Window event any area can dispatch to show a short mock notice. */
export const TOAST_EVENT = "mintframe:toast";

export function toast(message: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<string>(TOAST_EVENT, { detail: message }));
  }
}

export default function Toaster() {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setMessage(detail);
      setKey((k) => k + 1);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMessage(null), 2600);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[10003] flex justify-center">
      <div
        key={key}
        role="status"
        className="shell-pop-in rounded-xl bg-[#060606] px-3 py-2.5 text-[13px] font-medium leading-4 text-white/95 shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      >
        {message}
      </div>
    </div>
  );
}
