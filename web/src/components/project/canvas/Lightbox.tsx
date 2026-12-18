"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { downloadUrl } from "@/lib/api";
import type { Media } from "@/lib/types";
import { useToast } from "./shared";

export interface LightboxItem {
  media: Media;
  name: string;
  aspect: number;
}

interface Props {
  items: LightboxItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

/** Full-screen image preview: blurred dark backdrop, title top-left, download/close top-right, prev/next. */
export default function Lightbox({ items, index, onIndexChange, onClose }: Props) {
  const item = items[index];
  const notify = useToast();
  const count = items.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + count) % count);
      if (e.key === "ArrowRight") onIndexChange((index + 1) % count);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, count, onClose, onIndexChange]);

  if (!item) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${item.name} - Image Preview`}
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-[4px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-[linear-gradient(rgba(0,0,0,0.4),transparent)] p-[16px]">
        <div className="max-w-[80%] truncate text-[14px] leading-[20px] font-normal text-white/85">{item.name} - Image Preview</div>
        <div className="flex items-center gap-[8px]">
          <button
            type="button"
            aria-label="Download image"
            onClick={() => {
              notify(`Downloading ${item.name}…`);
              if (item.media.src) window.open(downloadUrl(item.media.src, item.name), "_blank", "noopener");
            }}
            className="rounded-[8px] bg-white/15 p-[8px] text-white/85 transition-colors duration-200 hover:bg-white/25 hover:text-white"
          >
            <Download className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="rounded-[8px] bg-white/15 p-[8px] text-white/85 transition-colors duration-200 hover:bg-white/25 hover:text-white"
          >
            <X className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div
        className="relative flex h-full w-full items-center justify-center px-[32px] pb-[32px] pt-[80px]"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous"
              onClick={() => onIndexChange((index - 1 + count) % count)}
              className="absolute inset-y-0 left-[16px] z-10 my-auto flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#ebebeb] text-[#212121] transition hover:brightness-110"
            >
              <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => onIndexChange((index + 1) % count)}
              className="absolute inset-y-0 right-[16px] z-10 my-auto flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#ebebeb] text-[#212121] transition hover:brightness-110"
            >
              <ChevronRight className="h-[16px] w-[16px]" strokeWidth={2} />
            </button>
          </>
        )}
        <figure className="flex h-full max-h-full min-h-0 max-w-full flex-col items-center gap-[12px]">
          <MediaPlaceholder
            key={index}
            media={item.media}
            labelSize="xl"
            controls
            className="h-full max-w-full rounded-[8px] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]"
          >
            <div className="h-full" style={{ aspectRatio: item.aspect }} />
          </MediaPlaceholder>
        </figure>
      </div>
    </div>,
    document.body,
  );
}
