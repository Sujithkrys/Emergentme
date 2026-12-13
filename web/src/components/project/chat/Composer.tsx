"use client";

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { BRAND } from "@/config/brand";
import { MicIcon, PlusThin, SendArrow } from "./icons";

interface Props {
  onSend: (text: string) => void;
  notify: (message: string) => void;
}

const LINE = 24;
const MAX_TEXT_HEIGHT = LINE * 8;

export default function Composer({ onSend, notify }: Props) {
  const [value, setValue] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasText = value.trim().length > 0;

  // Grow the textarea with its content, up to a cap.
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = `${Math.min(MAX_TEXT_HEIGHT, Math.max(LINE, ta.scrollHeight))}px`;
  }, [value]);

  const submit = () => {
    if (!hasText) return;
    onSend(value.trim());
    setValue("");
  };

  return (
    <div
      className="relative flex min-h-[100px] w-full cursor-text flex-col justify-between gap-3 rounded-2xl border-[0.8px] border-[#ebebeb] bg-white p-3 shadow-[0_42px_12.5px_rgba(0,0,0,0.02),0_19px_9.5px_rgba(0,0,0,0.03),0_5px_5px_rgba(0,0,0,0.03)] backdrop-blur-[50px]"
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
        className="thin-scroll block w-full resize-none border-0 bg-transparent text-[15px] font-normal leading-6 text-[#212121] outline-none placeholder:text-[#6f7173]"
        style={{ height: LINE }}
      />
      <div className="flex w-full items-end justify-between gap-1.5">
        <button
          type="button"
          aria-label="Attach files"
          onClick={() => fileRef.current?.click()}
          className="relative inline-flex size-8 items-center justify-center rounded-full text-[#6f7173] outline-none transition-[opacity,filter,transform,background-color] duration-100 hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-[#1a8dff] active:scale-95"
        >
          <PlusThin className="size-3" />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          className="hidden"
          onChange={(e) => {
            const n = e.target.files?.length ?? 0;
            if (n) notify(`${n} ${n === 1 ? "file" : "files"} attached (uploads aren't connected in this preview)`);
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Voice input"
            onClick={() => notify("Voice input isn't available in this preview.")}
            className="relative inline-flex size-8 items-center justify-center rounded-full text-[#6f7173] outline-none transition-[opacity,filter,transform,background-color] duration-100 hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-[#1a8dff] active:scale-95"
          >
            <MicIcon className="h-4 w-3" />
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!hasText}
            aria-label="Send"
            className={clsx(
              "relative inline-flex size-8 items-center justify-center rounded-full bg-[#212121] text-[#ebebeb] shadow-[0_0.636px_0.318px_rgba(0,0,0,0.1)] outline-none transition-[opacity,filter,transform] duration-100 focus-visible:ring-2 focus-visible:ring-[#1a8dff]",
              hasText ? "hover:brightness-125 active:scale-95" : "cursor-default opacity-20",
            )}
          >
            <span className="inline-flex size-[17.5px] items-center justify-center">
              <SendArrow className="size-4" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
