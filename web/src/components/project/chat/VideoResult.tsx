"use client";

import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react";
import clsx from "clsx";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { VideoVersion } from "@/lib/types";
import Tooltip from "./Tooltip";
import {
  BookmarkIcon,
  ChevronDownThin,
  CoinIcon,
  DownloadIcon,
  PlayIcon,
  PolishIcon,
  ShareIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  UpscaleIcon,
} from "./icons";

interface Props {
  video: VideoVersion;
  timestamp: string;
  /** The newest version gets the Polish / Upscale actions */
  latest: boolean;
  onOpen: () => void;
  notify: (message: string) => void;
}

type Vote = "up" | "down" | null;

/** Credits the 4K upscale costs (mocked; nothing is spent). */
const UPSCALE_COST = 7;

export default function VideoResult({ video, timestamp, latest, onOpen, notify }: Props) {
  const [vote, setVote] = useState<Vote>(null);
  const [saved, setSaved] = useState(false);
  // The card's backdrop blur makes it a stacking context, so lift the whole result while the
  // Upscale popover is open; otherwise later messages would paint over the popover.
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      className={clsx(
        "flex w-full max-w-[512px] flex-col items-stretch gap-2 self-start",
        menuOpen && "relative z-20",
      )}
    >
      <div className="flex w-full max-w-[480px] flex-col items-start gap-2">
        <div
          role="button"
          tabIndex={0}
          aria-label={`Open ${video.title}, version ${video.version}`}
          onClick={onOpen}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen();
            }
          }}
          className="group relative flex w-full cursor-pointer flex-col rounded-2xl border-[0.8px] border-[#ebebeb] bg-white p-3 backdrop-blur-[50px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a8dff]"
        >
          <div className="flex w-full items-center gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="break-words text-[16px] font-[520] leading-6 tracking-[-0.16px] text-[#212121]">
                  {video.title}
                </span>
                <span className="flex flex-wrap items-center gap-x-1 text-[12px] font-[480] leading-5 text-[#939393]">
                  <span>Version {video.version}</span>
                  <span className="flex items-center gap-x-1">
                    <span className="font-[520]">•</span>
                    <span>{video.resolution}</span>
                  </span>
                  <span className="flex items-center gap-x-1">
                    <span className="font-[520]">•</span>
                    <span>{video.durationLabel}</span>
                  </span>
                </span>
              </span>
              {latest && (
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => notify("Polishing isn't connected in this preview, so no credits were used.")}
                    className="relative inline-flex h-7 items-center justify-center gap-1 rounded-lg bg-[#212121] px-4 py-1 text-[#ebebeb] shadow-[inset_0_2px_4px_rgba(255,255,255,0.1),inset_0_-2px_2px_rgba(0,0,0,0.2)] outline-none transition-[opacity,filter,transform] duration-100 hover:brightness-125 focus-visible:ring-2 focus-visible:ring-[#1a8dff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa] active:translate-y-px"
                  >
                    <PolishIcon className="size-4 shrink-0" />
                    <span className="ml-0.5 truncate text-[14px] font-[520] leading-6">Polish video</span>
                  </button>
                  <UpscaleButton
                    onOpenChange={setMenuOpen}
                    onUpscale={(q) =>
                      notify(`${q} upscale isn't connected in this preview, so no credits were used.`)
                    }
                  />
                </div>
              )}
            </div>
            <MediaPlaceholder
              media={{ ...video.media, label: undefined }}
              className="h-[100px] w-[56px] shrink-0 rounded-xl transition-[transform,box-shadow] duration-300 ease-out group-hover:shadow-[0_8px_24px_rgba(0,0,0,0.16)] motion-safe:group-hover:-translate-y-1"
            >
              <span className="absolute inset-0 bg-black/[0.08]" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-8 items-center justify-center rounded-full border-[0.8px] border-[#ebebeb] bg-[#1c1c1c] text-[#ebebeb]">
                  <PlayIcon className="size-4" />
                </span>
              </span>
            </MediaPlaceholder>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded">
              <ActionButton
                icon={ThumbUpIcon}
                label={vote === "up" ? "Liked it" : "Good response"}
                tooltip="Liked it"
                small
                align="start"
                active={vote === "up"}
                onClick={() => setVote((v) => (v === "up" ? null : "up"))}
              />
            </span>
            <span className="flex size-5 items-center justify-center rounded">
              <ActionButton
                icon={ThumbDownIcon}
                label={vote === "down" ? "Didn't like it" : "Bad response"}
                tooltip="Didn't like it"
                small
                active={vote === "down"}
                onClick={() => setVote((v) => (v === "down" ? null : "down"))}
              />
            </span>
            <ActionButton
              icon={BookmarkIcon}
              label={`Save version ${video.version}`}
              tooltip={saved ? "Saved" : `Save version ${video.version}`}
              active={saved}
              onClick={() => {
                setSaved((v) => !v);
                notify(saved ? `Version ${video.version} removed from saved` : `Version ${video.version} saved`);
              }}
            />
            <ActionButton
              icon={DownloadIcon}
              label="Download video"
              tooltip="Download"
              onClick={() => notify("Downloads start once rendering is connected.")}
            />
            <ActionButton
              icon={ShareIcon}
              label="Share"
              tooltip="Share"
              onClick={() => {
                const link = `${typeof window !== "undefined" ? window.location.origin : ""}/v/${video.id}`;
                navigator.clipboard?.writeText(link).catch(() => {});
                notify("Share link copied");
              }}
            />
          </div>
          <span className="whitespace-nowrap text-[12px] font-[480] leading-5 text-[#939393]">{timestamp}</span>
        </div>
      </div>
    </div>
  );
}

function ActionButton({
  icon: Icon,
  label,
  tooltip,
  small,
  active,
  align,
  onClick,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  tooltip: string;
  small?: boolean;
  active?: boolean;
  align?: "start" | "center";
  onClick?: () => void;
}) {
  return (
    <Tooltip label={tooltip} align={align}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        className={clsx(
          "relative inline-flex items-center justify-center rounded-lg outline-none transition-[opacity,filter,transform] duration-100 hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-[#1a8dff] active:scale-95",
          small ? "size-5" : "size-6",
          active ? "text-[#212121]" : small ? "text-[#939393]" : "text-[#6f7173]",
        )}
      >
        <Icon className={clsx("size-4", active && "[&_path]:fill-current [&_path]:[fill-opacity:0.14]")} />
      </button>
    </Tooltip>
  );
}

type Quality = "4K" | "1080p";

const QUALITIES: { id: Quality; title: string; caption: string; current?: boolean; cost?: number }[] = [
  { id: "4K", title: "4K", caption: "Ultra HD, sharpest for TVs", cost: UPSCALE_COST },
  { id: "1080p", title: "1080p", caption: "Full HD, for big screens", current: true },
];

function UpscaleButton({
  onUpscale,
  onOpenChange,
}: {
  onUpscale: (q: Quality) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    onOpenChange(open);
  }, [open, onOpenChange]);
  const [quality, setQuality] = useState<Quality>("4K");
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const selected = QUALITIES.find((q) => q.id === quality)!;

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        // Same look open or closed, as in the reference; only keyboard focus adds a ring.
        className="relative inline-flex h-7 items-center justify-center gap-1 rounded-lg bg-[#ebebeb] px-3 py-1 text-black/85 shadow-[inset_0_2px_4px_1.45px_rgba(255,255,255,0.1),inset_0_-2px_2px_rgba(0,0,0,0.2),0_0_0_0.36px_#ebebeb] outline-none transition-[opacity,filter,transform] duration-100 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[#1a8dff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa] active:translate-y-px"
      >
        <span className="inline-flex w-full items-center justify-between gap-1">
          <span className="inline-flex min-w-0 items-center gap-1">
            <UpscaleIcon className="size-4 shrink-0" />
            <span className="truncate text-[14px] font-[520] leading-6">Upscale</span>
          </span>
          <ChevronDownThin className="size-4 shrink-0 text-[#212121]" />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Video quality"
          className="absolute left-0 top-[calc(100%+9px)] z-50 w-72 cursor-default rounded-xl border-[0.8px] border-black/[0.03] bg-white p-2 shadow-[0_2px_2px_rgba(0,0,0,0.1),0_8px_24px_rgba(0,0,0,0.06)]"
        >
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-col" role="radiogroup" aria-label="Video quality">
              {QUALITIES.map((q) => {
                const on = q.id === quality;
                return (
                  <button
                    key={q.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setQuality(q.id)}
                    className={clsx(
                      "flex min-h-14 w-full items-center rounded-lg border-[0.8px] px-3 py-2 text-left text-[14px] font-medium leading-5 text-[#212121] transition-colors",
                      on ? "border-black/[0.03] bg-black/[0.06]" : "border-transparent hover:bg-black/[0.03]",
                    )}
                  >
                    <span className="mr-2 flex size-4 shrink-0 items-center justify-center">
                      {on ? (
                        <span className="flex size-4 items-center justify-center rounded-full bg-[#006be8]">
                          <span className="size-2.5 rounded-full bg-white" />
                        </span>
                      ) : (
                        <span className="size-4 rounded-full border-[0.8px] border-[#c7c7c7] bg-white" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="text-[14px] font-semibold leading-6 text-[#212121]">{q.title}</span>
                        {q.current && (
                          <span className="inline-flex items-center rounded bg-black/[0.06] px-1.5 py-0.5 text-[12px] font-medium leading-[18px] text-[#212121]">
                            Current
                          </span>
                        )}
                      </span>
                      <span className="truncate text-[12px] font-[480] leading-5 text-[#6f7173]">{q.caption}</span>
                    </span>
                    {q.cost !== undefined && (
                      <span className="flex shrink-0 items-center gap-2 pr-2 text-[13px] font-medium leading-6 tracking-[-0.02em] text-[#6f7173]">
                        <span className="inline-flex items-center gap-1 tabular-nums" aria-label={`${q.cost} credits`}>
                          <CoinIcon className="size-3" />
                          <span>{q.cost}</span>
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="px-2 pb-1 pt-2">
              <button
                type="button"
                disabled={selected.current}
                onClick={() => {
                  setOpen(false);
                  onUpscale(selected.id);
                }}
                className="relative inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-[#212121] px-3 py-1 text-[#ebebeb] shadow-[inset_0_2px_4px_rgba(255,255,255,0.1),inset_0_-2px_2px_rgba(0,0,0,0.2)] transition-[opacity,filter] duration-100 hover:brightness-125 disabled:pointer-events-none disabled:opacity-40"
              >
                <span className="flex items-center gap-2 text-[14px] font-[520] leading-6">
                  Upscale
                  {selected.cost !== undefined && (
                    <span className="inline-flex items-center gap-1 tabular-nums" aria-label={`${selected.cost} credits`}>
                      <CoinIcon className="size-3" />
                      <span>{selected.cost}</span>
                    </span>
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
