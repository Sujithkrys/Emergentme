"use client";

import { useState } from "react";
import clsx from "clsx";
import { ArrowUp, Mic, Plus } from "lucide-react";

export interface FloatingPromptBarProps {
  /** True once the main prompt box has scrolled out of view */
  visible: boolean;
  onSubmit: (prompt: string) => void;
}

/**
 * Glassy prompt bar pinned to the bottom centre of the viewport while the
 * hero prompt box is scrolled out of view. Enter submits, Shift+Enter adds a line.
 */
export default function FloatingPromptBar({ visible, onSubmit }: FloatingPromptBarProps) {
  const [value, setValue] = useState("");
  const [listening, setListening] = useState(false);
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
        "fixed bottom-[26.4px] left-1/2 z-40 w-[608px] max-w-[calc(100vw-160px)] -translate-x-1/2 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
      )}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex h-[94.4px] flex-col rounded-2xl border border-black/[0.08] bg-white/80 shadow-[0_8px_32px_-6.4px_rgba(15,23,42,0.18),0_1.6px_4.8px_rgba(15,23,42,0.05)] backdrop-blur-xl transition-shadow focus-within:shadow-[0_11.2px_38.4px_-6.4px_rgba(15,23,42,0.24),0_1.6px_4.8px_rgba(15,23,42,0.06)]"
      >
        <textarea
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
          aria-label="Describe a video to make"
          className="thin-scroll min-h-0 flex-1 resize-none bg-transparent px-[12px] pt-[12px] text-[16px] leading-7 text-zinc-900 outline-none placeholder:text-zinc-600"
        />

        <div className="flex items-center justify-between px-3 pb-[10.4px]">
          <button
            type="button"
            aria-label="Add reference"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900"
          >
            <Plus size={18.4} strokeWidth={1.6} />
          </button>

          <div className="flex items-center gap-[6.4px]">
            <button
              type="button"
              aria-label={listening ? "Stop dictation" : "Dictate"}
              aria-pressed={listening}
              onClick={() => setListening((v) => !v)}
              className={clsx(
                "relative flex h-9 w-9 items-center justify-center rounded-full transition",
                listening ? "bg-red-50 text-red-500" : "text-zinc-500 hover:bg-black/5 hover:text-zinc-900",
              )}
            >
              {listening && (
                <span className="absolute inset-0 animate-ping rounded-full bg-red-400/30" />
              )}
              <Mic size={15.2} strokeWidth={1.8} />
            </button>
            <button
              type="submit"
              aria-label="Send"
              disabled={!canSend}
              className={clsx(
                "flex h-10 w-10 items-center justify-center rounded-full text-white transition",
                canSend ? "bg-zinc-900 hover:bg-black active:scale-95" : "cursor-not-allowed bg-zinc-300",
              )}
            >
              <ArrowUp size={15.2} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
