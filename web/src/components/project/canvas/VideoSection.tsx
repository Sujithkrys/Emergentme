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
        className="flex h-[36px] items-center gap-[6px] rounded-[8px] border border-[#e3e4e7] bg-white pl-[11px] pr-[10px] text-[18px] font-medium text-[#1f2329] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:bg-[#f7f8f9]"
      >
        <Expand className="h-[18px] w-[18px]" strokeWidth={2} />
        {value}
        <ChevronDown className={clsx("ml-[2px] h-[16px] w-[16px] transition-transform", open && "rotate-180")} strokeWidth={2} />
      </button>
      {open && (
        <div className="absolute left-0 top-[42px] z-20 w-full min-w-[126px] rounded-[10px] border border-[#e8e9ec] bg-white p-[4px] shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
          {RESOLUTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setValue(r);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-[7px] px-[10px] py-[7px] text-left text-[15px] text-[#1f2329] hover:bg-[#f3f4f6]"
            >
              {r}
              {r === value && <Check className="h-[15px] w-[15px] text-accent" strokeWidth={2.4} />}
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
      className="group h-[565px] w-[318px] shrink-0 cursor-pointer rounded-[20px] shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
    >
      <button
        type="button"
        aria-label={playing ? "Pause video" : "Play video"}
        onClick={() => setPlaying((p) => !p)}
        className="absolute inset-0 z-[1]"
      />
      <span
        className={clsx(
          "pointer-events-none absolute left-1/2 top-1/2 z-[2] flex h-[50px] w-[50px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-[2px] transition-opacity",
          playing ? "opacity-0 group-hover:opacity-100" : "opacity-100",
        )}
      >
        {playing ? (
          <Pause className="h-[18px] w-[18px] fill-white" strokeWidth={0} />
        ) : (
          <Play className="ml-[2px] h-[18px] w-[18px] fill-white" strokeWidth={0} />
        )}
      </span>
      <button
        type="button"
        aria-label={muted ? "Unmute" : "Mute"}
        onClick={() => setMuted((m) => !m)}
        className="absolute right-[18px] top-[19px] z-[2] flex h-[24px] w-[24px] items-center justify-center rounded text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)] hover:bg-white/15"
      >
        {muted ? <VolumeX className="h-[17px] w-[17px]" strokeWidth={2} /> : <Volume2 className="h-[17px] w-[17px]" strokeWidth={2} />}
      </button>
      <button
        type="button"
        aria-label="Full screen"
        className="absolute bottom-[14px] right-[12px] z-[2] flex h-[24px] w-[24px] items-center justify-center rounded text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)] hover:bg-white/15"
      >
        <Maximize2 className="h-[18px] w-[18px]" strokeWidth={2} />
      </button>
      {started && (
        <div className="pointer-events-none absolute inset-x-[16px] bottom-[46px] z-[2] text-white">
          <div className="mb-[6px] flex justify-between text-[11px] font-medium tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
            <span>{fmt(elapsed)}</span>
            <span>{video.durationLabel}</span>
          </div>
          <div className="h-[3px] rounded-full bg-white/35">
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
      <div className="relative flex h-[70px] shrink-0 items-center justify-between border-b border-[#ededf0] pl-[21px] pr-[19px]">
        <div className="flex items-center gap-[8px] text-[#3b3b3b]">
          <Video className="h-[23px] w-[23px]" strokeWidth={1.7} />
          <span className="text-[20px] font-semibold">Video</span>
        </div>
        {video && (
          <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[10px]">
            <ResolutionChip initial={video.resolution} />
            <button
              type="button"
              aria-label="Inspect frame"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-[8px] border border-[#e3e4e7] bg-white text-[#1f2329] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:bg-[#f7f8f9]"
            >
              <ScanSearch className="h-[19px] w-[19px]" strokeWidth={1.9} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            className="flex h-[40px] items-center rounded-[8px] bg-[#f1f2f4] px-[19px] text-[18px] font-semibold text-[#1f2329] transition hover:bg-[#e7e8eb]"
          >
            Download
          </button>
          <button
            type="button"
            className="flex h-[40px] items-center rounded-[8px] bg-[#006be8] px-[18px] text-[18px] font-semibold text-white transition hover:bg-[#005fd0]"
          >
            Share
          </button>
        </div>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-[10px]">
        {video ? (
          <div className="flex flex-col items-center pb-[24px] pt-[20px]">
            <Player key={video.id} video={video} />
            <div className="mt-[34px] flex items-center gap-[22px] text-[16px]">
              <span className="text-[18px] text-[#6b7079]">How did you find this video?</span>
              <button
                type="button"
                onClick={() => setFeedback((f) => (f === "good" ? null : "good"))}
                className={clsx(
                  "flex items-center gap-[8px] rounded-[6px] px-[2px] transition",
                  feedback === "good" ? "text-accent" : "text-[#30343a] hover:text-black",
                )}
              >
                <ThumbsUp className={clsx("h-[18px] w-[18px]", feedback === "good" && "fill-accent/15")} strokeWidth={1.8} />
                Good
              </button>
              <button
                type="button"
                onClick={() => setFeedback((f) => (f === "bad" ? null : "bad"))}
                className={clsx(
                  "flex items-center gap-[8px] rounded-[6px] px-[2px] transition",
                  feedback === "bad" ? "text-[#d4380d]" : "text-[#30343a] hover:text-black",
                )}
              >
                <ThumbsDown className={clsx("h-[18px] w-[18px]", feedback === "bad" && "fill-[#d4380d]/15")} strokeWidth={1.8} />
                Bad
              </button>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-[16px] text-[#8b9099]">
            No video yet. Your director will render one after the scenes are approved.
          </div>
        )}
      </div>
    </div>
  );
}
