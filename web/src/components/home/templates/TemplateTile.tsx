"use client";

import clsx from "clsx";
import { Bookmark, Shuffle } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Template } from "@/lib/types";

interface Props {
  template: Template;
  saved: boolean;
  onToggleSave: (id: string) => void;
  onUse: (template: Template) => void;
  /** Size of the placeholder's overlay label */
  labelSize: "sm" | "md" | "lg" | "xl";
  className?: string;
}

/**
 * One template preview. On hover/focus it reveals a bookmark button (top-left),
 * a blue "Try now" remix button (top-right) and the template title (bottom-left).
 */
export default function TemplateTile({
  template,
  saved,
  onToggleSave,
  onUse,
  labelSize,
  className,
}: Props) {
  const reveal =
    "opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100";

  return (
    <div
      className={clsx(
        "group relative isolate overflow-hidden rounded-[10px] bg-zinc-200 shadow-[0_0_0_1px_rgba(15,23,42,0.04)]",
        className,
      )}
    >
      <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:scale-[1.045]">
        <MediaPlaceholder media={template.media} labelSize={labelSize} className="h-full w-full" />
      </div>

      {/* Readability scrim for the title */}
      <div
        className={clsx(
          "pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 via-black/20 to-transparent",
          reveal,
        )}
      />
      <div
        className={clsx(
          "pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 to-transparent",
          reveal,
        )}
      />

      <button
        type="button"
        aria-label={saved ? `Remove ${template.title} from saved` : `Save ${template.title}`}
        aria-pressed={saved}
        onClick={() => onToggleSave(template.id)}
        className={clsx(
          "absolute left-[10px] top-[10px] flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
          saved ? "opacity-100" : reveal,
        )}
      >
        <Bookmark size={18} strokeWidth={2} className={clsx(saved && "fill-white")} />
      </button>

      <button
        type="button"
        onClick={() => onUse(template)}
        className={clsx(
          "absolute right-[10px] top-[10px] flex h-10 items-center gap-1.5 rounded-lg bg-accent pl-3 pr-3.5 text-[17px] font-medium text-white shadow-[0_4px_14px_rgba(22,119,255,0.35)] transition hover:bg-[#0f6af0] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
          reveal,
        )}
      >
        <Shuffle size={17} strokeWidth={2.2} />
        Try now
      </button>

      <p
        className={clsx(
          "pointer-events-none absolute bottom-[19px] left-[18px] right-[18px] truncate text-[17px] font-semibold leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.35)]",
          reveal,
        )}
      >
        {template.title}
      </p>
    </div>
  );
}
