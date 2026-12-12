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
        className="flex w-full items-center justify-between rounded-[16px] border border-[#ebebeb] bg-white p-[15px] text-left transition-shadow hover:shadow-[0_2px_10px_rgba(0,0,0,0.06)]"
      >
        <div className="min-w-0">
          <div className="truncate text-[20px] font-medium leading-[30px] text-[#212121]">{video.title}</div>
          <div className="truncate text-[15px] leading-[30px] text-[#6f7173]">
            Version {video.version} • {video.resolution} • {video.durationLabel}
          </div>
        </div>
        <MediaPlaceholder
          media={{ ...video.media, label: undefined }}
          className="ml-[16px] h-[125px] w-[70px] shrink-0 rounded-[10px]"
        >
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#1c1c1c]/90 ring-1 ring-white/70">
              <Play className="ml-[2px] h-[13px] w-[13px] fill-white text-white" strokeWidth={2} />
            </span>
          </span>
        </MediaPlaceholder>
      </button>

      <div className="mt-[16px] flex h-[22px] items-center pl-[3px] text-[#6f7173]">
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
          className="ml-[17px]"
        />
        <IconAction
          icon={Bookmark}
          label="Save"
          active={saved}
          onClick={() => setSaved((v) => !v)}
          className="ml-[17px]"
        />
        <IconAction icon={Download} label="Download" className="ml-[22px]" />
        <IconAction icon={Share} label="Share" className="ml-[21px]" />
        <span className="ml-[16px] text-[15px]">{timestamp}</span>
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
        "flex h-[20px] w-[18px] items-center justify-center transition-colors hover:text-[#212121]",
        active ? "text-[#212121]" : "text-[#6f7173]",
        className,
      )}
    >
      <Icon className={clsx("h-[18px] w-[18px]", active && "fill-[#212121]/15")} strokeWidth={1.7} />
    </button>
  );
}
