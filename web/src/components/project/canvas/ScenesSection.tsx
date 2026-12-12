"use client";

import { useState } from "react";
import { EllipsisVertical, Maximize, Pause, Play, Volume2 } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { Scene } from "@/lib/types";
import { ScenesIcon } from "./icons";
import { ApprovedBadge, DownloadAllButton, SectionHeader } from "./shared";

/** Fake, stable progress for each tile so the bars look like real players. */
const PROGRESS = [0.46, 0.38, 0.51, 0.36, 0.42, 0.3];

function SceneTile({ scene }: { scene: Scene }) {
  const [playing, setPlaying] = useState(false);
  const progress = PROGRESS[(scene.index - 1) % PROGRESS.length];

  return (
    <div>
      <MediaPlaceholder media={scene.media} labelSize="md" className="group rounded-[9.6px]">
        <div style={{ aspectRatio: scene.media.aspect ?? 9 / 16 }} />
        <div className="absolute inset-x-0 bottom-0 h-[88px] bg-gradient-to-t from-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-[16px] pb-[20.8px] text-white">
          <div className="flex items-center justify-between pl-[1.6px] pr-[1px]">
            <button
              type="button"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => setPlaying((p) => !p)}
              className="flex h-[19.2px] w-[19.2px] items-center justify-center rounded transition hover:bg-white/15"
            >
              {playing ? (
                <Pause className="h-[12.8px] w-[12.8px] fill-white" strokeWidth={0} />
              ) : (
                <Play className="h-[12.8px] w-[12.8px] fill-white" strokeWidth={0} />
              )}
            </button>
            <div className="flex items-center gap-[33.6px]">
              <Volume2 className="h-[16px] w-[16px]" strokeWidth={2.2} />
              <Maximize className="h-[13.6px] w-[13.6px]" strokeWidth={2.4} />
              <EllipsisVertical className="h-[14.4px] w-[14.4px]" strokeWidth={2.6} />
            </div>
          </div>
          <div className="mt-[14.4px] h-[2.4px] rounded-full bg-white/35">
            <div className="h-full rounded-full bg-white/90" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      </MediaPlaceholder>
      <h4 className="mt-[15.2px] text-[14.4px] font-semibold text-[#1f2329]">Scene {scene.index}</h4>
      <p className="mt-[4.8px] text-[12px] leading-[20px] text-[#7a7f88]">{scene.description}</p>
    </div>
  );
}

export default function ScenesSection({ scenes, approved }: { scenes: Scene[]; approved: boolean }) {
  return (
    <div className="flex h-full flex-col pt-[18.4px]">
      <SectionHeader
        className="pl-[17.6px] pr-[16px]"
        icon={<ScenesIcon className="h-[19.2px] w-[19.2px]" strokeWidth={1.7} />}
        title="Scenes"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="thin-scroll mt-[17.6px] min-h-0 flex-1 overflow-y-auto pb-[19.2px] pl-[16px] pr-[9.6px]">
        <div className="grid grid-cols-4 gap-x-[17.6px] gap-y-[19.2px] pr-[14.4px]">
          {scenes.map((s) => (
            <SceneTile key={s.id} scene={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
