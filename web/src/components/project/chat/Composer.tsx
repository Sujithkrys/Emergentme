"use client";

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowUp, Mic, Plus } from "lucide-react";
import { BRAND } from "@/config/brand";

interface Props {
  onSend: (text: string) => void;
}

const MIN_TEXT_HEIGHT = 49.6; // includes the 16px top padding
const MAX_TEXT_HEIGHT = 176;

export default function Composer({ onSend }: Props) {
  const [value, setValue] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const hasText = value.trim().length > 0;

  // Grow the textarea with its content, up to a cap.
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = `${Math.min(MAX_TEXT_HEIGHT, Math.max(MIN_TEXT_HEIGHT, ta.scrollHeight))}px`;
  }, [value]);

  const submit = () => {
    if (!hasText) return;
    onSend(value.trim());
    setValue("");
  };

  return (
    <div
      className="cursor-text rounded-[12.8px] border border-[#ebebeb] bg-white shadow-[0_1.6px_3.2px_rgba(0,0,0,0.04),0_6.4px_19.2px_rgba(0,0,0,0.09)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) taRef.current?.focus();
      }}
    >
      <textarea
        ref={taRef}
        value={value}
        rows={1}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={BRAND.replyPlaceholder}
        aria-label={BRAND.replyPlaceholder}
        className="thin-scroll block w-full resize-none bg-transparent px-[12px] pt-[12.8px] text-[14.8px] leading-[20.8px] text-[#212121] outline-none placeholder:text-[#6b7280]"
        style={{ height: MIN_TEXT_HEIGHT }}
      />
      <div className="mt-[4px] flex items-center justify-between pb-[12px] pl-[13.6px] pr-[12px]">
        <button
          type="button"
          aria-label="Add attachment"
          className="flex h-[28.8px] w-[28.8px] items-center justify-center rounded-full text-[#374151] transition-colors hover:bg-black/5"
        >
          <Plus className="h-[16px] w-[16px]" strokeWidth={1.5} />
        </button>
        <div className="flex items-center gap-[9.6px]">
          <button
            type="button"
            aria-label="Voice input"
            className="flex h-[28.8px] w-[28.8px] items-center justify-center rounded-full text-[#1f2937] transition-colors hover:bg-black/5"
          >
            <Mic className="h-[15.2px] w-[15.2px]" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!hasText}
            aria-label="Send message"
            className={clsx(
              "flex h-[32px] w-[32px] items-center justify-center rounded-full text-white transition-colors",
              hasText ? "bg-[#212121] hover:bg-black" : "cursor-default bg-[#d4d4d4]",
            )}
          >
            <ArrowUp className="h-[14.4px] w-[14.4px]" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}
