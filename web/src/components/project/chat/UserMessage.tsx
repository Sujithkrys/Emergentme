"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Media } from "@/lib/types";
import { useCopy } from "./useCopy";

interface Props {
  text: string;
  attachments?: Media[];
  timestamp: string;
  compact: boolean;
}

/** Height of the text area when a long message is collapsed (~7.8 lines at 30px). */
const COLLAPSED_TEXT_HEIGHT = 188;
const ATTACHMENT_HEIGHT = 218.4;

export default function UserMessage({ text, attachments, timestamp, compact }: Props) {
  const textRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { copied, copy } = useCopy();

  // Measure whether the message is long enough to need the collapse affordance.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setOverflows(el.scrollHeight > COLLAPSED_TEXT_HEIGHT + 24);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  const collapsed = overflows && !expanded;

  return (
    <div className="flex flex-col items-end">
      {attachments && attachments.length > 0 && (
        <div className="mb-[9.6px] flex max-w-full justify-end gap-[9.6px] overflow-x-auto no-scrollbar">
          {attachments.map((m, i) => (
            <MediaPlaceholder
              key={i}
              media={m}
              labelSize="sm"
              className="shrink-0 rounded-[9.6px]"
            >
              {/* sizes the placeholder; width follows the attachment aspect */}
              <span
                aria-hidden
                className="block"
                style={{ height: ATTACHMENT_HEIGHT, width: Math.round(ATTACHMENT_HEIGHT * (m.aspect ?? 0.66)) }}
              />
            </MediaPlaceholder>
          ))}
        </div>
      )}

      <div
        className={clsx(
          "relative rounded-[12.8px] bg-bubble pl-[15.2px] pr-[15.2px] pt-[10.4px] text-[14.8px] leading-[24px] text-[#212121]",
          compact ? "max-w-[393.6px]" : "max-w-[587.2px]",
          collapsed ? "pb-0" : overflows ? "pb-[36.8px]" : "pb-[10.4px]",
        )}
      >
        <div
          ref={textRef}
          className="overflow-hidden whitespace-pre-wrap break-words"
          style={collapsed ? { maxHeight: COLLAPSED_TEXT_HEIGHT } : undefined}
        >
          {text}
        </div>

        {collapsed && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[62.4px] rounded-b-[12.8px] bg-gradient-to-b from-bubble/0 via-bubble/70 to-bubble/95"
          />
        )}

        {overflows && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Collapse message" : "Expand message"}
            className="absolute bottom-[8.8px] right-[8px] flex h-[25.6px] w-[25.6px] items-center justify-center rounded-[8px] bg-[#d3e3f5] text-[#1f2937] transition-colors hover:bg-[#c3d7ef]"
          >
            {expanded ? (
              <ChevronUp className="h-[14.4px] w-[14.4px]" strokeWidth={2.2} />
            ) : (
              <ChevronDown className="h-[14.4px] w-[14.4px]" strokeWidth={2.2} />
            )}
          </button>
        )}
      </div>

      <div className="mr-[8px] mt-[12.8px] flex h-[16px] items-center gap-[9.6px] text-[12px] text-[#6f7173]">
        <button
          type="button"
          onClick={() => copy(text)}
          aria-label="Copy message"
          className="flex h-[17.6px] w-[17.6px] items-center justify-center rounded-md text-[#6f7173] transition-colors hover:bg-black/5 hover:text-[#374151]"
        >
          {copied ? (
            <Check className="h-[13.6px] w-[13.6px]" strokeWidth={1.8} />
          ) : (
            <Copy className="h-[13.6px] w-[13.6px] -scale-x-100" strokeWidth={1.6} />
          )}
        </button>
        <span>{timestamp}</span>
      </div>
    </div>
  );
}
