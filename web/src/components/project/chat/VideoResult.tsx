"use client";

import { useState } from "react";
import clsx from "clsx";
import { Bookmark, Download, Play, Share, ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { VideoVersion } from "@/lib/types";

interface Props {
  video: VideoVersion;
  timestamp: string;
  onOpen: () => void;
}

type Vote = "up" | "down" | null;

export default function VideoResult({ video, timestamp, onOpen }: Props) {
  const [vote, setVote] = useState<Vote>(null);
  const [saved, setSaved] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center justify-between rounded-[12.8px] border border-[#ebebeb] bg-white p-[12px] text-left transition-shadow hover:shadow-[0_1.6px_8px_rgba(0,0,0,0.06)]"
      >
        <div className="min-w-0">
          <div className="truncate text-[16px] font-medium leading-[24px] text-[#212121]">{video.title}</div>
          <div className="truncate text-[12px] leading-[24px] text-[#6f7173]">
            Version {video.version} • {video.resolution} • {video.durationLabel}
          </div>
        </div>
        <MediaPlaceholder
          media={{ ...video.media, label: undefined }}
          className="ml-[12.8px] h-[100px] w-[56px] shrink-0 rounded-[8px]"
        >
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-[27.2px] w-[27.2px] items-center justify-center rounded-full bg-[#1c1c1c]/90 ring-1 ring-white/70">
              <Play className="ml-[1.6px] h-[10.4px] w-[10.4px] fill-white text-white" strokeWidth={2} />
            </span>
          </span>
        </MediaPlaceholder>
      </button>

      <div className="mt-[12.8px] flex h-[17.6px] items-center pl-[2.4px] text-[#6f7173]">
        <IconAction
          icon={ThumbsUp}
          label="Good result"
          active={vote === "up"}
          onClick={() => setVote((v) => (v === "up" ? null : "up"))}
        />
        <IconAction
          icon={ThumbsDown}
          label="Bad result"
          active={vote === "down"}
          onClick={() => setVote((v) => (v === "down" ? null : "down"))}
          className="ml-[13.6px]"
        />
        <IconAction
          icon={Bookmark}
          label="Save"
          active={saved}
          onClick={() => setSaved((v) => !v)}
          className="ml-[13.6px]"
        />
        <IconAction icon={Download} label="Download" className="ml-[17.6px]" />
        <IconAction icon={Share} label="Share" className="ml-[16.8px]" />
        <span className="ml-[12.8px] text-[12px]">{timestamp}</span>
      </div>
    </div>
  );
}

function IconAction({
  icon: Icon,
  label,
  active,
  onClick,
  className,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        "flex h-[16px] w-[14.4px] items-center justify-center transition-colors hover:text-[#212121]",
        active ? "text-[#212121]" : "text-[#6f7173]",
        className,
      )}
    >
      <Icon className={clsx("h-[14.4px] w-[14.4px]", active && "fill-[#212121]/15")} strokeWidth={1.7} />
    </button>
  );
}
