"use client";

import { useEffect, useRef, useState } from "react";
import { EllipsisVertical, Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Scene } from "@/lib/types";
import { ScenesIcon } from "./icons";
import { ApprovedBadge, DownloadAllButton, SectionHeading, useDismiss, useToast } from "./shared";

const CLIP_SECONDS = 8;

/** Scene clip with a native-looking video control bar (play, volume, full screen, more, progress). */
function SceneTile({ scene }: { scene: Scene }) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [t, setT] = useState(0);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const notify = useToast();
  useDismiss(menu, menuRef, () => setMenu(false));

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setT((v) => {
        const next = v + 0.1;
        if (next >= CLIP_SECONDS) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  const progress = t / CLIP_SECONDS;

  return (
    <article className="flex min-w-0 flex-col gap-[12px]">
      <div
        ref={tileRef}
        className="group/tile relative aspect-[9/16] w-full overflow-hidden rounded-[12px] border-[0.8px] border-[#ebebeb] bg-[#060606]"
      >
        <div className="absolute inset-0">
          <MediaPlaceholder media={scene.media} labelSize="md" className="h-full w-full" />
        </div>
        <button
          type="button"
          aria-label={playing ? `Pause scene ${scene.index}` : `Play scene ${scene.index}`}
          onClick={() => setPlaying((p) => !p)}
          className="absolute inset-0"
        />
        {/* native-style controls */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[110px] bg-[linear-gradient(transparent,rgba(0,0,0,0.55))]" />
        <div className="absolute inset-x-0 bottom-0 px-[17px] pb-[19px]">
          <div className="relative flex h-[24px] items-center text-white">
            <button
              type="button"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => setPlaying((p) => !p)}
              className="absolute -left-[4px] flex h-[24px] w-[24px] items-center justify-center rounded-full hover:bg-white/15"
            >
              {playing ? (
                <Pause className="h-[13px] w-[13px] fill-white" strokeWidth={0} />
              ) : (
                <Play className="h-[13px] w-[13px] fill-white" strokeWidth={0} />
              )}
            </button>
            <button
              type="button"
              aria-label={muted ? "Unmute" : "Mute"}
              onClick={() => setMuted((m) => !m)}
              className="absolute left-[66px] flex h-[24px] w-[24px] items-center justify-center rounded-full hover:bg-white/15"
            >
              {muted ? (
                <VolumeX className="h-[15px] w-[15px]" strokeWidth={2.2} />
              ) : (
                <Volume2 className="h-[15px] w-[15px] fill-white" strokeWidth={2.2} />
              )}
            </button>
            <button
              type="button"
              aria-label="Full screen"
              onClick={() => void tileRef.current?.requestFullscreen?.().catch(() => {})}
              className="absolute left-[114px] flex h-[24px] w-[24px] items-center justify-center rounded-full hover:bg-white/15"
            >
              <Maximize className="h-[13px] w-[13px]" strokeWidth={2.4} />
            </button>
            <div ref={menuRef} className="absolute -right-[3px]">
              <button
                type="button"
                aria-label="More options"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
                className="flex h-[24px] w-[24px] items-center justify-center rounded-full hover:bg-white/15"
              >
                <EllipsisVertical className="h-[15px] w-[15px]" strokeWidth={2.6} />
              </button>
              {menu && (
                <div className="absolute bottom-[30px] right-0 z-20 w-[150px] rounded-[8px] bg-white py-[4px] text-[13px] text-[#212121] shadow-[0_6px_20px_rgba(0,0,0,0.2)]">
                  {["Download", "Playback speed", "Picture in picture"].map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setMenu(false);
                        notify(`${label} (demo)`);
                      }}
                      className="block w-full px-[12px] py-[6px] text-left hover:bg-black/[0.05]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={CLIP_SECONDS}
            aria-valuenow={Math.round(t)}
            tabIndex={0}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setT(Math.min(CLIP_SECONDS - 0.1, ((e.clientX - r.left) / r.width) * CLIP_SECONDS));
            }}
            className="relative mt-[12px] h-[6px] cursor-pointer"
          >
            <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/40">
              <div className="h-full rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-[4px]">
        <span className="text-[14px] leading-[24px] font-semibold text-[#212121]">Scene {scene.index}</span>
        <p className="line-clamp-3 text-[12px] leading-[20px] font-[480] text-[#6f7173]">{scene.description}</p>
      </div>
    </article>
  );
}

export default function ScenesSection({ scenes, approved }: { scenes: Scene[]; approved: boolean }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <SectionHeading
        icon={<ScenesIcon className="h-[19px] w-[19px]" strokeWidth={1.5} />}
        title="Scenes"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="h-full p-3 md:p-[16px]">
          <div className="thin-scroll h-full w-full overflow-y-auto">
            <div className="grid grid-cols-2 content-start gap-3 pr-[4px] md:grid-cols-4 md:gap-[16px]">
              {scenes.map((s) => (
                <SceneTile key={s.id} scene={s} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
