"use client";

import { toast } from "./toast";

/** Support chat launcher. Hidden on phones, where it would cover the composers' send buttons. */
export default function HelpButton() {
  return (
    <div className="group pointer-events-none fixed bottom-5 right-5 z-[10002] hidden h-12 w-12 md:block">
      <button
        type="button"
        aria-label="Open support chat"
        onClick={() => toast("Support chat isn't connected in this demo")}
        className="pointer-events-auto absolute inset-0 flex select-none items-center justify-center rounded-full bg-black text-white shadow-[0_4px_14px_rgba(0,0,0,0.16)] transition-transform duration-200 hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95"
      >
        <svg width="24" height="21" viewBox="0 0 24 21" fill="none" aria-hidden>
          <path
            d="M6 0.5H18C21.04 0.5 23.5 2.96 23.5 6V20.5H6C2.96 20.5 0.5 18.04 0.5 15V6C0.5 2.96 2.96 0.5 6 0.5Z"
            fill="white"
          />
          <rect x="7.6" y="7.2" width="2.2" height="5.2" rx="1.1" fill="black" />
          <rect x="14.2" y="7.2" width="2.2" height="5.2" rx="1.1" fill="black" />
        </svg>
      </button>
    </div>
  );
}
