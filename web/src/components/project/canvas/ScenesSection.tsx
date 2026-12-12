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
      <MediaPlaceholder media={scene.media} labelSize="md" className="group rounded-[12px]">
        <div style={{ aspectRatio: scene.media.aspect ?? 9 / 16 }} />
        <div className="absolute inset-x-0 bottom-0 h-[110px] bg-gradient-to-t from-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-[20px] pb-[26px] text-white">
          <div className="flex items-center justify-between pl-[2px] pr-[1px]">
            <button
              type="button"
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => setPlaying((p) => !p)}
              className="flex h-[24px] w-[24px] items-center justify-center rounded transition hover:bg-white/15"
            >
              {playing ? (
                <Pause className="h-[16px] w-[16px] fill-white" strokeWidth={0} />
              ) : (
                <Play className="h-[16px] w-[16px] fill-white" strokeWidth={0} />
              )}
            </button>
            <div className="flex items-center gap-[42px]">
              <Volume2 className="h-[20px] w-[20px]" strokeWidth={2.2} />
              <Maximize className="h-[17px] w-[17px]" strokeWidth={2.4} />
              <EllipsisVertical className="h-[18px] w-[18px]" strokeWidth={2.6} />
            </div>
          </div>
          <div className="mt-[18px] h-[3px] rounded-full bg-white/35">
            <div className="h-full rounded-full bg-white/90" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      </MediaPlaceholder>
      <h4 className="mt-[19px] text-[18px] font-semibold text-[#1f2329]">Scene {scene.index}</h4>
      <p className="mt-[6px] text-[15px] leading-[25px] text-[#7a7f88]">{scene.description}</p>
    </div>
  );
}

export default function ScenesSection({ scenes, approved }: { scenes: Scene[]; approved: boolean }) {
  return (
    <div className="flex h-full flex-col pt-[23px]">
      <SectionHeader
        className="pl-[22px] pr-[20px]"
        icon={<ScenesIcon className="h-[24px] w-[24px]" strokeWidth={1.7} />}
        title="Scenes"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="thin-scroll mt-[22px] min-h-0 flex-1 overflow-y-auto pb-[24px] pl-[20px] pr-[12px]">
        <div className="grid grid-cols-4 gap-x-[22px] gap-y-[24px] pr-[18px]">
          {scenes.map((s) => (
            <SceneTile key={s.id} scene={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
