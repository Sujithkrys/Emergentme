"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, Check, Copy, SquarePlay, X } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Project } from "@/lib/types";
import { detailsFor } from "./data";
import { CoinIcon } from "./icons";

/** Project details dialog: thumbnail + title, credits spent, created on, project id with copy. */
export default function DetailsModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const details = detailsFor(project);
  const thumb = project.videos[project.videos.length - 1]?.media ?? project.scenes[0]?.media;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[60] bg-[linear-gradient(rgba(0,0,0,0)_0%,rgba(0,0,0,0.6)_100%)] backdrop-blur-[5px] [clip-path:inset(56px_0_0_0)]"
        onMouseDown={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={project.title}
        className="fixed left-1/2 top-1/2 z-[60] flex w-[460px] max-w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border-[0.8px] border-[#ebebeb] bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)]"
      >
        <div className="flex w-full items-start gap-[8px] border-b-[0.8px] border-[#ebebeb] px-4 pb-4 pt-5 sm:px-[24px] sm:pb-[20px] sm:pt-[24px]">
          <div className="flex min-w-0 flex-1 items-center gap-[12px]">
            <div className="h-[40px] w-[40px] shrink-0 overflow-hidden rounded-[8px] border-[0.8px] border-black/[0.08] bg-white">
              {thumb && <MediaPlaceholder media={thumb} className="h-full w-full" />}
            </div>
            <p className="min-w-0 truncate text-[20px] leading-[24px] font-[620] tracking-[-0.2px] text-[#212121]">{project.title}</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-full text-[#6f7173] transition hover:bg-black/[0.06] active:scale-95"
          >
            <X className="h-[16px] w-[16px]" strokeWidth={2} />
          </button>
        </div>

        <div className="flex w-full flex-col px-[24px] pb-[24px] pt-[20px]">
          <div className="flex w-full flex-col items-start gap-[16px]">
            <div className="flex w-full min-w-0 flex-col items-start rounded-[12px] border-[0.8px] border-black/[0.08] bg-white p-[12px]">
              <p className="w-full text-[12px] leading-[20px] font-[520] text-[#939393]">Credits spent</p>
              <div className="flex w-full items-center gap-[6px]">
                <CoinIcon className="h-[16px] w-[16px] text-[#212121]" />
                <span className="truncate text-[14px] leading-[24px] font-[520] text-[#212121]">{details.creditsSpent}</span>
              </div>
            </div>

            <div className="flex w-full flex-col gap-[16px]">
              <div className="flex w-full flex-col items-start">
                <p className="w-full text-[12px] leading-[20px] font-[520] text-[#939393]">Created on</p>
                <div className="flex w-full items-center gap-[6px]">
                  <Calendar className="h-[18px] w-[18px] text-[#3b3b3b]" strokeWidth={1.4} />
                  <span className="truncate text-[14px] leading-[24px] font-[520] text-[#3b3b3b]">{details.createdOn}</span>
                </div>
              </div>
              <div className="flex w-full flex-col items-start">
                <p className="w-full text-[12px] leading-[20px] font-[520] text-[#939393]">Project ID</p>
                <div className="flex w-full items-center gap-[6px]">
                  <SquarePlay className="h-[18px] w-[18px] text-[#3b3b3b]" strokeWidth={1.4} />
                  <span className="min-w-0 flex-1 truncate text-[14px] leading-[24px] font-[520] text-[#3b3b3b]">
                    {details.projectId}
                  </span>
                  <button
                    type="button"
                    aria-label="Copy project ID"
                    onClick={() => {
                      void navigator.clipboard?.writeText(details.projectId).catch(() => {});
                      setCopied(true);
                    }}
                    className="group relative inline-flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#6f7173] transition-colors hover:text-[#212121]"
                  >
                    <span className="pointer-events-none absolute inset-[1px] rounded-[6px] bg-[#ebebeb] opacity-0 transition-opacity group-hover:opacity-100" />
                    <span className="relative flex">
                      {copied ? (
                        <Check className="h-[16px] w-[16px] text-[#417041]" strokeWidth={2} />
                      ) : (
                        <Copy className="h-[16px] w-[16px]" strokeWidth={1.6} />
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
