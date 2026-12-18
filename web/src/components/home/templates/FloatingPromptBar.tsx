"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { MicIcon, PlusIcon, SendArrowIcon } from "./icons";

export interface FloatingPromptBarProps {
  /** True once the main prompt box has scrolled out of view */
  visible: boolean;
  onSubmit: (prompt: string) => void;
}

/**
 * Glass "Make a video" composer docked to the bottom centre of the window
 * while the hero prompt is scrolled away. Enter submits, Shift+Enter = newline.
 */
export default function FloatingPromptBar({ visible, onSubmit }: FloatingPromptBarProps) {
  const [value, setValue] = useState("");
  const [listening, setListening] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim().length > 0;

  const submit = () => {
    const prompt = value.trim();
    if (!prompt) return;
    onSubmit(prompt);
    setValue("");
  };

  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={clsx(
        "fixed bottom-4 left-1/2 z-40 w-[608px] max-w-[calc(100vw-24px)] sm:bottom-[28px] sm:max-w-[calc(100vw-32px)] -translate-x-1/2 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[24px] opacity-0",
      )}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) textRef.current?.focus();
        }}
        className="flex flex-col gap-[8px] rounded-[16px] bg-white/90 p-[12px] shadow-[0_12px_32px_-10px_rgba(0,0,0,0.18),inset_0_0_0_1px_rgba(0,0,0,0.08)] transition-shadow duration-200 focus-within:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.24),inset_0_0_0_1px_rgba(0,0,0,0.12)]"
      >
        <div className="h-[30px]">
          <textarea
            ref={textRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder="Make a video"
            aria-label="Video prompt"
            className="no-scrollbar block h-[24px] w-full resize-none bg-transparent p-0 text-[16px] leading-[24px] text-[#1c1c1c] outline-none placeholder:text-[#45494d]"
          />
        </div>

        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            aria-label="Add a file or project"
            className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-full text-[#6f7173] transition-[background-color,transform] duration-100 hover:bg-black/[0.06] active:scale-95"
          >
            <PlusIcon size={20} />
          </button>

          <div className="flex items-center gap-[4px]">
            <button
              type="button"
              aria-label={listening ? "Stop voice recording" : "Start voice recording"}
              aria-pressed={listening}
              onClick={() => setListening((v) => !v)}
              className={clsx(
                "relative inline-flex h-[32px] w-[32px] items-center justify-center rounded-full transition-[background-color,transform] duration-100 active:scale-95",
                listening ? "bg-red-50 text-red-500" : "text-[#6f7173] hover:bg-black/[0.06]",
              )}
            >
              {listening && <span className="absolute inset-0 animate-ping rounded-full bg-red-400/30" />}
              <MicIcon size={16} />
            </button>
            <button
              type="submit"
              aria-label="Create video"
              disabled={!canSend}
              className={clsx(
                "inline-flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#212121] text-[#ebebeb] shadow-[0_0.636px_0.318px_rgba(0,0,0,0.1)] transition-[opacity,transform] duration-100",
                canSend ? "opacity-100 hover:bg-black active:scale-95" : "cursor-not-allowed opacity-20",
              )}
            >
              <SendArrowIcon size={16} />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
