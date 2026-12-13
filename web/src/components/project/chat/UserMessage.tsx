"use client";

import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import Lightbox, { type LightboxItem } from "@/components/project/canvas/Lightbox";
import type { Media } from "@/lib/types";
import { useCopy } from "./useCopy";
import { ChevronDownThin, CopyIcon } from "./icons";

interface Props {
  text: string;
  attachments?: Media[];
  timestamp: string;
}

/** A bubble taller than this is folded with a fade and a "Show full message" toggle. */
const COLLAPSED_HEIGHT = 200;
const PAD_Y = 24;
const ATTACHMENT_HEIGHT = 220;
const ATTACHMENT_MAX_WIDTH = 240;
/** The 0.8px border on both sides is part of the 220px box, like the reference images. */
const ATTACHMENT_BORDERS = 1.6;

export default function UserMessage({ text, attachments, timestamp }: Props) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { copied, copy } = useCopy();
  const [preview, setPreview] = useState<number | null>(null);
  const previewItems: LightboxItem[] = (attachments ?? []).map((m, i) => ({
    media: m,
    name: `${m.label ?? `Attachment ${i + 1}`}.png`,
    aspect: m.aspect ?? 0.66,
  }));

  // Measure whether the message is long enough to need the collapse affordance.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > COLLAPSED_HEIGHT - PAD_Y + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  const collapsed = overflows && !expanded;

  return (
    <div className="flex w-full flex-col items-end gap-2">
      {attachments && attachments.length > 0 && (
        <div className="flex max-w-[80%] flex-wrap justify-end gap-2">
          {attachments.map((m, i) => {
            const innerH = ATTACHMENT_HEIGHT - ATTACHMENT_BORDERS;
            // Like an <img> with max-h/max-w: keep the media's aspect, capped at 240px wide.
            const innerW = Math.min(ATTACHMENT_MAX_WIDTH - ATTACHMENT_BORDERS, innerH * (m.aspect ?? 0.66));
            return (
              <button
                key={i}
                type="button"
                onClick={() => setPreview(i)}
                aria-label={`Open ${previewItems[i].name}`}
                className="block shrink-0 rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[#1a8dff]"
              >
                <MediaPlaceholder
                  media={m}
                  labelSize="sm"
                  className="block rounded-[14px] border-[0.8px] border-[#ebebeb]"
                >
                  <span aria-hidden className="block" style={{ height: innerH, width: innerW }} />
                </MediaPlaceholder>
              </button>
            );
          })}
        </div>
      )}

      <div className="group/human-message flex w-full flex-col items-end">
        <div
          className={clsx(
            "relative flex max-w-[80%] overflow-hidden rounded-2xl bg-[#e6f0fa] px-4 pt-3",
            overflows ? "items-start" : "items-center justify-center",
            collapsed ? "max-h-[200px] pb-3" : overflows ? "pb-11" : "pb-3",
          )}
        >
          <p
            ref={textRef}
            className="min-w-0 whitespace-pre-wrap break-words text-[15px] font-[480] leading-6 text-black/85"
          >
            {text}
          </p>

          {collapsed && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(to_top,#e6f0fa,transparent)]"
            />
          )}

          {overflows && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? "Show less" : "Show full message"}
              aria-expanded={expanded}
              className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[rgba(26,141,255,0.09)] text-black/85 transition-transform duration-150 ease-out hover:scale-110"
            >
              <ChevronDownThin
                className={clsx("h-5 w-5 transition-transform", expanded && "rotate-180")}
                strokeWidth={1.5}
              />
            </button>
          )}
        </div>

        <div className="pointer-events-none flex items-center justify-end gap-1.5 p-2 opacity-0 transition-opacity duration-150 ease-in-out focus-within:pointer-events-auto focus-within:opacity-100 group-hover/human-message:pointer-events-auto group-hover/human-message:opacity-100">
          <button
            type="button"
            onClick={() => copy(text)}
            aria-label="Copy message"
            title={copied ? "Copied" : "Copy message"}
            className="group relative inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6f7173] transition-colors duration-200 hover:text-[#212121]"
          >
            <span className="pointer-events-none absolute inset-px rounded-[inherit] bg-[#ebebeb] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <span className="relative flex items-center justify-center">
              {copied ? (
                <Check className="size-4" strokeWidth={1.6} />
              ) : (
                <CopyIcon className="size-4" />
              )}
            </span>
          </button>
          <span className="whitespace-nowrap text-right text-[12px] font-[480] leading-5 text-[#6f7173]">
            {timestamp}
          </span>
        </div>
      </div>
      {preview !== null && (
        <Lightbox
          items={previewItems}
          index={preview}
          onIndexChange={setPreview}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
