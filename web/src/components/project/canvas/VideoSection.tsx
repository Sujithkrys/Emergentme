"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  ChevronDown,
  Clock,
  Expand,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ThumbsDown,
  ThumbsUp,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { BRAND } from "@/config/brand";
import { downloadUrl } from "@/lib/api";
import { GRADIENTS } from "@/lib/mock-data";
import type { VideoVersion } from "@/lib/types";
import { CoinIcon, PolishIcon } from "./icons";
import { POLISH_TIP, PROMO_DURATION_MS, UPSCALE_OPTIONS } from "./data";
import { FloatingTip, RAISED_BUTTON, useDismiss, useToast } from "./shared";

function parseDuration(label: string): number {
  const [m, s] = label.split(":").map((n) => parseInt(n, 10) || 0);
  return Math.max(1, m * 60 + s);
}

function fmt(sec: number) {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/* ------------------------------------------------------------ quality menu */

function QualityMenu({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string>("4k");
  const ref = useRef<HTMLSpanElement>(null);
  const notify = useToast();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  const target = UPSCALE_OPTIONS.find((o) => o.id === selected);
  const cost = target && "credits" in target ? target.credits : 0;

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-label={`Video quality: ${current}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          "inline-flex h-[28px] w-[102px] items-center justify-between gap-[4px] rounded-[8px] px-[10px] py-[2px] text-black/85 outline-none transition",
          RAISED_BUTTON,
          "focus-visible:ring-2 focus-visible:ring-[#006be8]/80",
        )}
      >
        <span className="inline-flex min-w-0 items-center gap-[4px]">
          <Expand className="h-[16px] w-[16px] shrink-0" strokeWidth={1.7} />
          <span className="text-[14px] leading-[24px] font-[520]">{current}</span>
        </span>
        <ChevronDown className="h-[16px] w-[16px] shrink-0 text-[#6f7173]" strokeWidth={1.4} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Video quality"
          className="absolute left-0 top-[36px] z-40 w-[288px] rounded-[12px] border-[0.8px] border-black/[0.03] bg-white p-[8px] shadow-[0_2px_2px_rgba(0,0,0,0.1),0_12px_32px_rgba(0,0,0,0.08)]"
        >
          <div className="flex flex-col gap-[2px]">
            <div className="flex flex-col" role="radiogroup" aria-label="Video quality">
              {UPSCALE_OPTIONS.map((o) => {
                const isSel = o.id === selected;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={isSel}
                    onClick={() => setSelected(o.id)}
                    className={clsx(
                      "flex min-h-[56px] w-full items-center rounded-[8px] border-[0.8px] px-[12px] py-[8px] text-left transition-colors",
                      isSel ? "border-black/[0.03] bg-black/[0.06]" : "border-transparent hover:bg-black/[0.03]",
                    )}
                  >
                    <span className="mr-[8px] flex h-[16px] w-[16px] shrink-0 items-center justify-center">
                      {isSel ? (
                        <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#006be8]">
                          <span className="h-[10px] w-[10px] rounded-full bg-white" />
                        </span>
                      ) : (
                        <span className="h-[16px] w-[16px] rounded-full border-[0.8px] border-[#c7c7c7] bg-white" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-[6px]">
                        <span className="text-[14px] leading-[24px] font-semibold text-[#212121]">{o.label}</span>
                        {"current" in o && (
                          <span className="inline-flex items-center rounded-[4px] bg-black/[0.06] px-[6px] py-[2px] text-[12px] leading-[18px] font-medium text-[#212121]">
                            Current
                          </span>
                        )}
                      </span>
                      <span className="truncate text-[12px] leading-[20px] font-[480] text-[#6f7173]">{o.description}</span>
                    </span>
                    {"credits" in o && (
                      <span className="inline-flex shrink-0 items-center gap-[4px] text-[13px] leading-[24px] font-medium tracking-[-0.26px] text-[#6f7173] tabular-nums">
                        <CoinIcon filled className="h-[12px] w-[12px]" />
                        {o.credits}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="px-[8px] pb-[4px] pt-[8px]">
              <button
                type="button"
                disabled={!cost}
                onClick={() => {
                  setOpen(false);
                  notify(`Upscale to ${target?.label} needs ${cost} credits. Add credits to continue.`);
                }}
                className="inline-flex h-[32px] w-full items-center justify-center gap-[8px] rounded-[8px] bg-[#212121] px-[12px] py-[4px] text-[14px] leading-[24px] font-[520] text-[#ebebeb] transition hover:bg-[#2c2c2c] active:translate-y-px disabled:pointer-events-none disabled:opacity-50"
              >
                Upscale
                {cost > 0 && (
                  <span className="inline-flex items-center gap-[4px] tabular-nums">
                    <CoinIcon filled sparkle="#212121" className="h-[12px] w-[12px]" />
                    {cost}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}

function PolishButton() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const notify = useToast();
  return (
    <>
      <button
        type="button"
        aria-label="Polish video"
        onMouseEnter={(e) => setAnchor(e.currentTarget)}
        onMouseLeave={() => setAnchor(null)}
        onFocus={(e) => setAnchor(e.currentTarget)}
        onBlur={() => setAnchor(null)}
        onClick={() => notify("Polishing needs credits. Add credits to continue.")}
        className={clsx("flex h-[28px] w-[28px] items-center justify-center rounded-[8px] text-[#212121] transition", RAISED_BUTTON)}
      >
        <PolishIcon className="h-[16px] w-[16px]" strokeWidth={1.7} />
      </button>
      <FloatingTip anchor={anchor} gap={7}>
        <div className="rounded-[12px] bg-[#060606] px-[12px] py-[10px]">
          <span className="flex w-[264px] flex-col gap-[2px] text-left">
            <span className="text-[14px] leading-[16px] font-[520] text-white/95">{POLISH_TIP.title}</span>
            <span className="text-[13px] leading-[18px] font-[480] text-white/95 opacity-70">{POLISH_TIP.body}</span>
          </span>
        </div>
      </FloatingTip>
    </>
  );
}

/* ------------------------------------------------------------------ player */

const CHROME_BTN =
  "grid h-[28px] w-[28px] place-items-center rounded-full text-white/95 transition hover:bg-white/15 active:scale-95";

function Player({ video }: { video: VideoVersion }) {
  const src = video.media.kind === "video" ? video.media.src : undefined;
  const [realDuration, setRealDuration] = useState<number | null>(null);
  const duration = realDuration ?? parseDuration(video.durationLabel);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [videoState, setVideoState] = useState<"loading" | "ready" | "error">("loading");
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  /** The rendered MP4 drives playback; without one (mock / still rendering) a timer stands in. */
  const live = Boolean(src) && videoState !== "error";

  // Mock playback clock (no real video).
  useEffect(() => {
    if (!playing || live) return;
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
  }, [playing, duration, live]);

  // Real playback: the element follows the play/pause and mute state.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !live) return;
    if (playing) {
      el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, live]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  const seekTo = (t: number) => {
    const next = Math.min(Math.max(0, t), Math.max(0, duration - 0.1));
    setElapsed(next);
    if (live && videoRef.current) videoRef.current.currentTime = next;
  };
  const seek = (delta: number) => seekTo(elapsed + delta);

  const started = playing || elapsed > 0;
  const frameAspect = src && video.media.aspect ? video.media.aspect : 9 / 16;

  return (
    <div
      ref={frameRef}
      aria-label="Video player"
      className={clsx(
        "group/player relative shrink-0 overflow-hidden rounded-[16px] bg-[#060606]",
        // Portrait box by default (mock + 9:16); a rendered landscape or square film gets a box of its own shape.
        frameAspect > 1.01 ? "w-full max-w-[720px]" : frameAspect > 0.99 ? "aspect-square w-[476px] max-w-full" : "aspect-[9/16] w-[268px] max-w-full",
      )}
      style={frameAspect > 1.01 ? { aspectRatio: String(frameAspect) } : undefined}
    >
      <div className="absolute inset-0">
        <MediaPlaceholder media={src ? { ...video.media, src: undefined } : video.media} className="h-full w-full" />
      </div>
      {live && (
        <video
          ref={videoRef}
          src={src}
          poster={video.media.poster}
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setRealDuration(d);
            setVideoState("ready");
          }}
          onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={(e) => {
            e.currentTarget.currentTime = 0;
            setElapsed(0);
            setPlaying(false);
          }}
          onError={() => {
            setVideoState("error");
            setPlaying(false);
          }}
          className={clsx(
            "absolute inset-0 h-full w-full bg-[#060606] object-contain transition-opacity duration-300",
            videoState === "ready" ? "opacity-100" : "opacity-0",
          )}
        />
      )}
      {/* scrim */}
      <div className="pointer-events-none absolute inset-0 bg-[rgba(6,6,6,0.1)] bg-[linear-gradient(rgba(6,6,6,0.35),transparent_22%,transparent_70%,rgba(6,6,6,0.55))]" />
      {/* click target */}
      <button
        type="button"
        aria-label={playing ? "Pause video" : "Play video"}
        onClick={() => setPlaying((p) => !p)}
        className="absolute inset-0 cursor-pointer"
      />

      {/* top chrome */}
      <div className="absolute left-[10px] right-[11px] top-[10px] flex justify-end">
        <button type="button" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted((m) => !m)} className={CHROME_BTN}>
          {muted ? <VolumeX className="h-[16px] w-[16px]" strokeWidth={1.6} /> : <Volume2 className="h-[16px] w-[16px]" strokeWidth={1.6} />}
        </button>
      </div>

      {/* center chrome */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-[20px]">
        <button
          type="button"
          aria-label="Back 10 seconds"
          onClick={() => seek(-10)}
          className={clsx(CHROME_BTN, "pointer-events-auto relative opacity-0 group-hover/player:opacity-100", started && !playing && "opacity-100")}
        >
          <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.6} />
          <span className="absolute text-[7px] font-semibold">10</span>
        </button>
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlaying((p) => !p)}
          className={clsx(
            "pointer-events-auto grid h-[40px] w-[40px] place-items-center rounded-full bg-white/[0.17] text-white/95 shadow-[0_6px_24px_rgba(6,6,6,0.4)] backdrop-blur-[24px] backdrop-saturate-[1.6] transition active:scale-95",
            playing && "opacity-0 group-hover/player:opacity-100",
          )}
        >
          {playing ? (
            <Pause className="h-[18px] w-[18px] fill-current" strokeWidth={1.6} />
          ) : (
            <Play className="ml-[2px] h-[18px] w-[18px] fill-current" strokeWidth={1.6} />
          )}
        </button>
        <button
          type="button"
          aria-label="Forward 10 seconds"
          onClick={() => seek(10)}
          className={clsx(CHROME_BTN, "pointer-events-auto relative opacity-0 group-hover/player:opacity-100", started && !playing && "opacity-100")}
        >
          <RotateCw className="h-[18px] w-[18px]" strokeWidth={1.6} />
          <span className="absolute text-[7px] font-semibold">10</span>
        </button>
      </div>

      {/* bottom chrome */}
      <div className="absolute bottom-[7px] left-[10px] right-[5px] flex h-[28px] items-center gap-[10px]">
        <div
          className={clsx(
            "flex min-w-0 flex-1 items-center gap-[8px] text-[11px] font-medium text-white/95 tabular-nums transition-opacity",
            started ? "opacity-100" : "opacity-0 group-hover/player:opacity-100",
          )}
        >
          <span>{fmt(elapsed)}</span>
          <div
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={Math.round(elapsed)}
            tabIndex={0}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seekTo(((e.clientX - r.left) / r.width) * duration);
            }}
            className="relative h-[14px] flex-1 cursor-pointer"
          >
            <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/30">
              <div className="h-full rounded-full bg-white" style={{ width: `${(elapsed / duration) * 100}%` }} />
            </div>
          </div>
          <span className="text-white/70">{realDuration ? fmt(realDuration) : video.durationLabel}</span>
        </div>
        <button
          type="button"
          aria-label="Full view"
          onClick={() => {
            const el = frameRef.current;
            if (!el) return;
            if (document.fullscreenElement) void document.exitFullscreen();
            else void el.requestFullscreen?.().catch(() => {});
          }}
          className={CHROME_BTN}
        >
          <Maximize2 className="h-[16px] w-[16px]" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- promo card */

function useCountdown(totalMs: number) {
  const [end] = useState(() => Date.now() + totalMs);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, end - now);
  const d = Math.floor(left / 86400000);
  const h = Math.floor((left % 86400000) / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return `${d}d ${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

const GLASS_BTN =
  "inline-flex h-[28px] w-[28px] items-center justify-center rounded-full bg-[rgba(26,26,26,0.32)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1),0_1px_2px_rgba(6,6,6,0.05)] backdrop-blur-[16px] backdrop-saturate-[1.4] transition hover:bg-[rgba(26,26,26,0.45)] active:scale-95";

function PromoCard() {
  const countdown = useCountdown(PROMO_DURATION_MS);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const notify = useToast();

  return (
    <div className="mx-auto w-full max-w-[768px] pb-[16px] pt-[8px]">
      <div
        className="group/promo relative isolate flex h-[202px] justify-center overflow-hidden rounded-[16px] [clip-path:inset(0_round_16px)] bg-[#060606] px-[28px] pb-[54px] pt-[24px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
      >
        <div
          className={clsx("absolute inset-0 -z-[1] transition-transform duration-[8000ms] ease-linear", !paused && "group-hover/promo:scale-110")}
          style={{ background: GRADIENTS.dusk }}
        />
        <span className="absolute inset-0 -z-[1] bg-[rgba(6,6,6,0.18)] bg-[radial-gradient(62%_110%,rgba(6,6,6,0.8)_0%,rgba(6,6,6,0.45)_55%,transparent_100%)]" />

        <span className="flex min-w-0 max-w-full flex-col items-center gap-[16px] text-center">
          <span className="flex min-w-0 max-w-full flex-col items-center gap-[8px]">
            <span className="flex h-[40px] items-center text-[24px] leading-[28px] font-semibold tracking-[-0.4px] text-white">
              {BRAND.promo.title}
            </span>
            <span className="text-[16px] leading-[20px] font-medium tracking-[-0.16px] text-balance text-white/95">
              {BRAND.promo.body}
            </span>
          </span>
          <button
            type="button"
            onClick={() => notify(`${BRAND.promo.title} Offer details are coming soon.`)}
            className="inline-flex h-[40px] items-center justify-center rounded-[12px] bg-[linear-gradient(#f9f9f9,#d9d9d9)] px-[18px] text-[16px] leading-[20px] font-[520] tracking-[-0.16px] text-[#1c1c1c] shadow-[inset_0_1px_0_#fff,inset_0_-1px_0_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.6),0_2px_6px_rgba(6,6,6,0.3)] transition hover:brightness-105 active:translate-y-px"
          >
            {BRAND.promo.cta}
          </button>
        </span>

        <div className="absolute inset-x-0 bottom-0">
          <div className="flex h-[30px] items-center justify-center gap-[6px] border-t-[0.8px] border-white/[0.14] bg-[rgba(6,6,6,0.8)] px-[20px] text-[12px] leading-[20px] font-[480] backdrop-blur-[16px]">
            <Clock className="h-[12px] w-[12px] text-[#dedede]" strokeWidth={2} />
            <span className="text-[#dedede]">Ends in</span>
            <span className="text-white/95 tabular-nums">{countdown}</span>
          </div>
        </div>

        <span className="absolute right-[10px] top-[10px] flex gap-[6px] opacity-0 transition-opacity group-hover/promo:opacity-100">
          <button type="button" aria-label={muted ? "Turn sound on" : "Turn sound off"} onClick={() => setMuted((m) => !m)} className={GLASS_BTN}>
            {muted ? <VolumeX className="h-[16px] w-[16px]" strokeWidth={2} /> : <Volume2 className="h-[16px] w-[16px]" strokeWidth={2} />}
          </button>
          <button type="button" aria-label={paused ? "Play" : "Pause"} onClick={() => setPaused((p) => !p)} className={GLASS_BTN}>
            {paused ? <Play className="h-[16px] w-[16px]" strokeWidth={2} /> : <Pause className="h-[16px] w-[16px]" strokeWidth={2} />}
          </button>
        </span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- section */

function FeedbackButton({
  label,
  pressed,
  onClick,
  flip,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  flip?: boolean;
}) {
  const Icon = flip ? ThumbsDown : ThumbsUp;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        "group inline-flex h-[28px] items-center justify-center rounded-[8px] transition hover:bg-black/[0.06] active:scale-95",
        pressed && "bg-[rgba(26,141,255,0.09)] hover:bg-[rgba(26,141,255,0.14)]",
      )}
    >
      <span className="flex items-center gap-[4px] px-[4px]">
        <span className="flex rounded-[4px] p-[2px]">
          <Icon className={clsx("h-[16px] w-[16px]", pressed ? "text-[#006be8]" : "text-[#212121]")} strokeWidth={1.3} />
        </span>
        <span className={clsx("text-[12px] leading-[20px] font-[480]", pressed ? "text-[#006be8]" : "text-[#212121]")}>{label}</span>
      </span>
    </button>
  );
}

export default function VideoSection({ videos }: { videos: VideoVersion[] }) {
  const video = videos[videos.length - 1];
  const mp4 = video?.media.kind === "video" ? video.media.src : undefined;
  const [feedback, setFeedback] = useState<"good" | "bad" | null>(null);
  const notify = useToast();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[56px] shrink-0 items-center justify-between gap-[8px] border-b-[0.8px] border-[#ebebeb] bg-white px-[12px] md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:justify-normal md:px-[16px]">
        {/* On phones the step tabs above already say "Video", so the title gives its room to the actions. */}
        <h2 className="hidden min-w-0 items-center gap-[4px] md:flex text-[16px] leading-[24px] font-[620] tracking-[-0.16px] text-[#3b3b3b]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center text-[#212121]">
            <Video className="h-[20px] w-[20px]" strokeWidth={1.4} />
          </span>
          <span className="truncate">Video</span>
        </h2>
        <div className="flex shrink-0 items-center gap-[8px]">
          {video && (
            <>
              <QualityMenu current={video.resolution} />
              <PolishButton />
            </>
          )}
        </div>
        <div className="justify-self-end">
          <div className="flex shrink-0 items-center gap-[8px]">
            {mp4 ? (
              <a
                href={downloadUrl(mp4, `${video.title}.mp4`)}
                download={`${video.title}.mp4`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => notify(`Downloading ${video.title} (${video.resolution})…`)}
                className="inline-flex h-[32px] items-center rounded-[8px] bg-black/[0.06] px-[12px] py-[2px] md:px-[16px] text-[14px] leading-[24px] font-semibold text-black/85 transition hover:brightness-110 active:translate-y-px disabled:opacity-50"
              >
                Download
              </a>
            ) : (
              <button
                type="button"
                disabled={!video}
                onClick={() => notify(`Downloading ${video?.title ?? "video"} (${video?.resolution ?? ""})…`)}
                className="inline-flex h-[32px] items-center rounded-[8px] bg-black/[0.06] px-[12px] py-[2px] md:px-[16px] text-[14px] leading-[24px] font-semibold text-black/85 transition hover:brightness-110 active:translate-y-px disabled:opacity-50"
              >
                Download
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const link = mp4 ?? `${window.location.origin}/share/${video?.id ?? "video"}`;
                void navigator.clipboard?.writeText(link).catch(() => {});
                notify("Share link copied to clipboard");
              }}
              className="inline-flex h-[32px] items-center rounded-[8px] bg-[#006be8] px-[12px] py-[2px] md:px-[16px] text-[14px] leading-[24px] font-semibold text-white transition hover:bg-[#005fd0] active:translate-y-px"
            >
              Share
            </button>
          </div>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="h-full p-[16px]">
          <div className="thin-scroll h-full w-full overflow-y-auto">
            {video ? (
              <div className="flex min-h-full flex-col justify-center gap-[16px]">
                <div className="flex flex-none flex-col">
                  <div className="flex justify-center">
                    <Player key={video.id} video={video} />
                  </div>
                  <div className="mt-[16px] flex w-full flex-wrap items-center justify-center gap-x-[12px] gap-y-[4px] px-[16px] py-[8px]">
                    <p className="text-[15px] leading-[24px] font-[480] text-[#6f7173]">How did you find this video?</p>
                    <div className="flex shrink-0 items-start gap-[12px]">
                      <FeedbackButton
                        label="Good"
                        pressed={feedback === "good"}
                        onClick={() => setFeedback((f) => (f === "good" ? null : "good"))}
                      />
                      <FeedbackButton
                        label="Bad"
                        flip
                        pressed={feedback === "bad"}
                        onClick={() => setFeedback((f) => (f === "bad" ? null : "bad"))}
                      />
                    </div>
                  </div>
                  <PromoCard />
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-[14px] text-[#6f7173]">
                No video yet. Your director will render one after the scenes are approved.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
