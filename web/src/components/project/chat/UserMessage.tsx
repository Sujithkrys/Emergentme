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
const COLLAPSED_TEXT_HEIGHT = 235;
const ATTACHMENT_HEIGHT = 273;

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
      setOverflows(el.scrollHeight > COLLAPSED_TEXT_HEIGHT + 30);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  const collapsed = overflows && !expanded;

  return (
    <div className="flex flex-col items-end">
      {attachments && attachments.length > 0 && (
        <div className="mb-[12px] flex max-w-full justify-end gap-[12px] overflow-x-auto no-scrollbar">
          {attachments.map((m, i) => (
            <MediaPlaceholder
              key={i}
              media={m}
              labelSize="sm"
              className="shrink-0 rounded-[12px]"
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
          "relative rounded-[16px] bg-bubble pl-[19px] pr-[19px] pt-[13px] text-[18.5px] leading-[30px] text-[#212121]",
          compact ? "max-w-[492px]" : "max-w-[734px]",
          collapsed ? "pb-0" : overflows ? "pb-[46px]" : "pb-[13px]",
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
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[78px] rounded-b-[16px] bg-gradient-to-b from-bubble/0 via-bubble/70 to-bubble/95"
          />
        )}

        {overflows && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Collapse message" : "Expand message"}
            className="absolute bottom-[11px] right-[10px] flex h-[32px] w-[32px] items-center justify-center rounded-[10px] bg-[#d3e3f5] text-[#1f2937] transition-colors hover:bg-[#c3d7ef]"
          >
            {expanded ? (
              <ChevronUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
            ) : (
              <ChevronDown className="h-[18px] w-[18px]" strokeWidth={2.2} />
            )}
          </button>
        )}
      </div>

      <div className="mr-[10px] mt-[16px] flex h-[20px] items-center gap-[12px] text-[15px] text-[#6f7173]">
        <button
          type="button"
          onClick={() => copy(text)}
          aria-label="Copy message"
          className="flex h-[22px] w-[22px] items-center justify-center rounded-md text-[#6f7173] transition-colors hover:bg-black/5 hover:text-[#374151]"
        >
          {copied ? (
            <Check className="h-[17px] w-[17px]" strokeWidth={1.8} />
          ) : (
            <Copy className="h-[17px] w-[17px] -scale-x-100" strokeWidth={1.6} />
          )}
        </button>
        <span>{timestamp}</span>
      </div>
    </div>
  );
}
