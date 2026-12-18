"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";
import { PurchaseCreditsGlyph } from "./icons";
import { CREDIT_PACKS, CURRENCY, PRICE_PER_CREDIT } from "./data";
import { toast } from "./toast";

interface Props {
  open: boolean;
  onClose: () => void;
}

const DARK_BTN_SHADOW =
  "shadow-[0_0_20px_0_rgba(255,255,255,0.1),inset_0_-2px_1px_0_rgba(0,0,0,0.2),inset_0_2px_2px_0_rgba(255,255,255,0.2)]";

export default function BuyCreditsModal({ open, onClose }: Props) {
  const [amount, setAmount] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const value = Number(amount.replace(/,/g, ""));
  const customCredits = Number.isFinite(value) && value > 0 ? Math.floor(value / PRICE_PER_CREDIT) : 0;

  const buy = (credits: number) => {
    toast(`Checkout is disabled in this demo (${credits.toLocaleString("en-US")} credits)`);
  };

  return (
    <div className="fixed inset-0 z-[10001] flex items-center justify-center p-3 sm:p-0" role="dialog" aria-modal="true" aria-label="Purchase Credits">
      <div className="shell-fade-in absolute inset-0 backdrop-blur-[4px]" onClick={onClose}>
        <div className="absolute inset-0 bg-black/45" />
      </div>

      <div className="shell-modal-in relative flex max-h-[90dvh] w-full flex-col sm:w-auto overflow-y-auto rounded-2xl border-[0.8px] border-[#e6e9eb] bg-[#fafbfc] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]">
        <div className="mx-auto w-full max-w-[960px]">
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="absolute right-3 top-3 z-20 sm:right-6 sm:top-6 rounded-full bg-[#fafbfc] p-2 text-[#5c6166] backdrop-blur-lg transition-colors hover:bg-[#edeff2]"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>

          <div className="flex flex-col gap-5 p-4 pb-4 pr-14 sm:p-6 sm:pb-5">
            <div className="flex items-center gap-2">
              <PurchaseCreditsGlyph />
              <h2 className="text-[19px] font-semibold sm:text-[22px] leading-[30px] tracking-[-0.44px] text-[#2e3133]">Purchase Credits</h2>
            </div>
          </div>

          <div className="px-4 pb-4 pt-0 sm:px-6 sm:pb-6">
            <div className="grid w-full grid-cols-2 gap-3 sm:w-[692px] sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6">
              {CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.credits}
                  className="relative flex h-full flex-col rounded-[16px] border-[0.8px] border-[#d7dbe0] p-1 transition-colors hover:border-[#b9bfc7]"
                >
                  <div className="relative flex min-h-[132px] flex-1 flex-col items-center justify-between gap-4 overflow-hidden rounded-[12px] border-[0.8px] border-[#e6e9eb] bg-[#f3f4f5] px-3 pb-3 pt-5 sm:min-h-[200px] sm:px-5 sm:pb-5 sm:pt-8">
                    <div className="flex flex-col items-center">
                      <span className="inline-flex items-center justify-center gap-1 text-center text-[16px] font-semibold sm:text-[20px] leading-7 tracking-[-0.45px] text-[#2e3133]">
                        {pack.credits.toLocaleString("en-US")} credits
                      </span>
                      <div className="flex items-center gap-2 text-[16px] font-medium leading-6">
                        <span className="font-jetbrains text-[#1f991f]">{pack.price}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => buy(pack.credits)}
                      className={clsx(
                        "h-[40px] w-full rounded-[10px] sm:min-w-[166px] bg-[#2e3133] px-3 py-2 text-[16px] font-semibold leading-6 tracking-[-0.2px] text-[#fafbfc] transition-[color,background-color,opacity] duration-200 hover:bg-[#3e4245]",
                        DARK_BTN_SHADOW,
                      )}
                    >
                      Buy Now
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-2 sm:mt-6">
              <p className="text-[14px] font-medium leading-5 text-[#737980]">Custom amount</p>
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-start">
                <div
                  onClick={() => inputRef.current?.focus()}
                  className="h-[44px] flex-1 cursor-text rounded-[8px] border-[0.8px] border-[#e6e9eb] bg-[#f3f4f5] py-2 pl-3 pr-2 transition-colors focus-within:border-[#c9ced4]"
                >
                  <div className="flex h-full items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="shrink-0 text-[16px] font-medium leading-6 text-[#8a9199]">{CURRENCY}</span>
                      <input
                        ref={inputRef}
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                        placeholder="Enter custom amount"
                        className="min-w-0 flex-1 bg-transparent text-[16px] font-medium leading-6 tracking-[-0.32px] text-[#2e3133] caret-[#2e3133] outline-none placeholder:text-[#8a9199]"
                      />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={customCredits === 0}
                  onClick={() => buy(customCredits)}
                  className={clsx(
                    "relative h-[44px] shrink-0 overflow-hidden rounded-[10px] bg-[#2e3133] px-6 py-2 text-[16px] font-semibold leading-6 tracking-[-0.2px] text-white shadow-[0_0_20px_0_rgba(243,202,95,0.1)] transition-colors hover:bg-[#3e4245]",
                    customCredits === 0 && "cursor-not-allowed opacity-50 hover:bg-[#2e3133]",
                  )}
                >
                  Buy {customCredits.toLocaleString("en-US")} Credits
                  <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_-2px_1px_0_rgba(0,0,0,0.2),inset_0_2px_2px_0_rgba(255,255,255,0.2)]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
