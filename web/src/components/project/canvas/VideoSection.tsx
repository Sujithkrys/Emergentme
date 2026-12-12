"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Check,
  ChevronDown,
  Expand,
  Maximize2,
  Pause,
  Play,
  ScanSearch,
  ThumbsDown,
  ThumbsUp,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { VideoVersion } from "@/lib/types";

const RESOLUTIONS = ["720p", "1080p"];

function parseDuration(label: string): number {
  const [m, s] = label.split(":").map((n) => parseInt(n, 10) || 0);
  return Math.max(1, m * 60 + s);
}

function fmt(sec: number) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function ResolutionChip({ initial }: { initial: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-[28.8px] items-center gap-[4.8px] rounded-[6.4px] border border-[#e3e4e7] bg-white pl-[8.8px] pr-[8px] text-[14.4px] font-medium text-[#1f2329] shadow-[0_1px_1.6px_rgba(15,23,42,0.06)] transition hover:bg-[#f7f8f9]"
      >
        <Expand className="h-[14.4px] w-[14.4px]" strokeWidth={2} />
        {value}
        <ChevronDown className={clsx("ml-[1.6px] h-[12.8px] w-[12.8px] transition-transform", open && "rotate-180")} strokeWidth={2} />
      </button>
      {open && (
        <div className="absolute left-0 top-[33.6px] z-20 w-full min-w-[100.8px] rounded-[8px] border border-[#e8e9ec] bg-white p-[3.2px] shadow-[0_6.4px_19.2px_rgba(15,23,42,0.12)]">
          {RESOLUTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setValue(r);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-[5.6px] px-[8px] py-[5.6px] text-left text-[12px] text-[#1f2329] hover:bg-[#f3f4f6]"
            >
              {r}
              {r === value && <Check className="h-[12px] w-[12px] text-accent" strokeWidth={2.4} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Player({ video }: { video: VideoVersion }) {
  const duration = parseDuration(video.durationLabel);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setElapsed((e) => {
        const next = e + 0.1;
        if (next >= duration) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, duration]);

  const started = playing || elapsed > 0;

  return (
    <MediaPlaceholder
      media={video.media}
      labelSize="lg"
      className="group h-[452px] w-[254.4px] shrink-0 cursor-pointer rounded-[16px] shadow-[0_1.6px_6.4px_rgba(15,23,42,0.08)]"
    >
      <button
        type="button"
        aria-label={playing ? "Pause video" : "Play video"}
        onClick={() => setPlaying((p) => !p)}
        className="absolute inset-0 z-[1]"
      />
      <span
        className={clsx(
          "pointer-events-none absolute left-1/2 top-1/2 z-[2] flex h-[40px] w-[40px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-[1.6px] transition-opacity",
          playing ? "opacity-0 group-hover:opacity-100" : "opacity-100",
        )}
      >
        {playing ? (
          <Pause className="h-[14.4px] w-[14.4px] fill-white" strokeWidth={0} />
        ) : (
          <Play className="ml-[1.6px] h-[14.4px] w-[14.4px] fill-white" strokeWidth={0} />
        )}
      </span>
      <button
        type="button"
        aria-label={muted ? "Unmute" : "Mute"}
        onClick={() => setMuted((m) => !m)}
        className="absolute right-[14.4px] top-[15.2px] z-[2] flex h-[19.2px] w-[19.2px] items-center justify-center rounded text-white drop-shadow-[0_1px_1.6px_rgba(0,0,0,0.4)] hover:bg-white/15"
      >
        {muted ? <VolumeX className="h-[13.6px] w-[13.6px]" strokeWidth={2} /> : <Volume2 className="h-[13.6px] w-[13.6px]" strokeWidth={2} />}
      </button>
      <button
        type="button"
        aria-label="Full screen"
        className="absolute bottom-[11.2px] right-[9.6px] z-[2] flex h-[19.2px] w-[19.2px] items-center justify-center rounded text-white drop-shadow-[0_1px_1.6px_rgba(0,0,0,0.4)] hover:bg-white/15"
      >
        <Maximize2 className="h-[14.4px] w-[14.4px]" strokeWidth={2} />
      </button>
      {started && (
        <div className="pointer-events-none absolute inset-x-[12.8px] bottom-[36.8px] z-[2] text-white">
          <div className="mb-[4.8px] flex justify-between text-[8.8px] font-medium tabular-nums drop-shadow-[0_1px_1.6px_rgba(0,0,0,0.45)]">
            <span>{fmt(elapsed)}</span>
            <span>{video.durationLabel}</span>
          </div>
          <div className="h-[2.4px] rounded-full bg-white/35">
            <div className="h-full rounded-full bg-white" style={{ width: `${(elapsed / duration) * 100}%` }} />
          </div>
        </div>
      )}
    </MediaPlaceholder>
  );
}

export default function VideoSection({ videos }: { videos: VideoVersion[] }) {
  const video = videos[videos.length - 1];
  const [feedback, setFeedback] = useState<"good" | "bad" | null>(null);

  return (
    <div className="flex h-full flex-col">
      <div className="relative flex h-[56px] shrink-0 items-center justify-between border-b border-[#ededf0] pl-[16.8px] pr-[15.2px]">
        <div className="flex items-center gap-[6.4px] text-[#3b3b3b]">
          <Video className="h-[18.4px] w-[18.4px]" strokeWidth={1.7} />
          <span className="text-[16px] font-semibold">Video</span>
        </div>
        {video && (
          <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[8px]">
            <ResolutionChip initial={video.resolution} />
            <button
              type="button"
              aria-label="Inspect frame"
              className="flex h-[28.8px] w-[28.8px] items-center justify-center rounded-[6.4px] border border-[#e3e4e7] bg-white text-[#1f2329] shadow-[0_1px_1.6px_rgba(15,23,42,0.06)] transition hover:bg-[#f7f8f9]"
            >
              <ScanSearch className="h-[15.2px] w-[15.2px]" strokeWidth={1.9} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-[9.6px]">
          <button
            type="button"
            className="flex h-[32px] items-center rounded-[6.4px] bg-[#f1f2f4] px-[15.2px] text-[14.4px] font-semibold text-[#1f2329] transition hover:bg-[#e7e8eb]"
          >
            Download
          </button>
          <button
            type="button"
            className="flex h-[32px] items-center rounded-[6.4px] bg-[#006be8] px-[14.4px] text-[14.4px] font-semibold text-white transition hover:bg-[#005fd0]"
          >
            Share
          </button>
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-[8px]">
        {video ? (
          <div className="flex flex-col items-center pb-[19.2px] pt-[16px]">
            <Player key={video.id} video={video} />
            <div className="mt-[27.2px] flex items-center gap-[17.6px] text-[12.8px]">
              <span className="text-[14.4px] text-[#6b7079]">How did you find this video?</span>
              <button
                type="button"
                onClick={() => setFeedback((f) => (f === "good" ? null : "good"))}
                className={clsx(
                  "flex items-center gap-[6.4px] rounded-[4.8px] px-[1.6px] transition",
                  feedback === "good" ? "text-accent" : "text-[#30343a] hover:text-black",
                )}
              >
                <ThumbsUp className={clsx("h-[14.4px] w-[14.4px]", feedback === "good" && "fill-accent/15")} strokeWidth={1.8} />
                Good
              </button>
              <button
                type="button"
                onClick={() => setFeedback((f) => (f === "bad" ? null : "bad"))}
                className={clsx(
                  "flex items-center gap-[6.4px] rounded-[4.8px] px-[1.6px] transition",
                  feedback === "bad" ? "text-[#d4380d]" : "text-[#30343a] hover:text-black",
                )}
              >
                <ThumbsDown className={clsx("h-[14.4px] w-[14.4px]", feedback === "bad" && "fill-[#d4380d]/15")} strokeWidth={1.8} />
                Bad
              </button>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-[12.8px] text-[#8b9099]">
            No video yet. Your director will render one after the scenes are approved.
          </div>
        )}
      </div>
    </div>
  );
}
