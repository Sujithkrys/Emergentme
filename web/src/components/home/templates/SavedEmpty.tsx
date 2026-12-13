"use client";

import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { GRADIENTS } from "@/lib/mock-data";
import { BookmarkIcon, CursorIcon } from "./icons";

interface Props {
  onBrowse: () => void;
}

const CARD_SHADOW = "shadow-[0_0_0_2px_#fff,0_10px_22px_-12px_rgba(0,0,0,0.4)]";

/** Empty state of the bookmark filter: fanned stack of cards + copy + CTA. */
export default function SavedEmpty({ onBrowse }: Props) {
  return (
    <div className="mx-[12px] flex flex-col items-center pb-[69px] pt-[70px] text-center">
      <div aria-hidden className="relative h-[131px] w-[207px]">
        <div
          className={`absolute left-[25px] top-[12px] h-[104px] w-[70px] -rotate-[10deg] overflow-hidden rounded-[10px] ${CARD_SHADOW}`}
        >
          <MediaPlaceholder media={{ gradient: GRADIENTS.ocean }} className="h-full w-full" />
        </div>
        <div
          className={`absolute right-[26px] top-[12px] h-[104px] w-[70px] rotate-[10deg] overflow-hidden rounded-[10px] ${CARD_SHADOW}`}
        >
          <MediaPlaceholder media={{ gradient: GRADIENTS.dusk }} className="h-full w-full" />
        </div>
        <div
          className={`absolute left-[65px] top-[4px] h-[115px] w-[78px] overflow-hidden rounded-[10px] ${CARD_SHADOW}`}
        >
          <MediaPlaceholder media={{ gradient: GRADIENTS.rose }} className="h-full w-full" />
          <b className="absolute left-[5px] top-[6px] grid h-[25px] w-[25px] place-items-center rounded-[7px] border-[0.8px] border-white/[0.14] bg-black/[0.467] text-white">
            <BookmarkIcon size={13} />
          </b>
        </div>
        <span className="absolute left-[100px] top-[48px]">
          <CursorIcon size={18} />
        </span>
      </div>

      <h3 className="mt-[20px] text-[18px] font-semibold leading-[24px] tracking-[-0.3px] text-[#1c1c1c]">
        Nothing saved yet
      </h3>
      <p className="mt-[6px] max-w-[358px] text-[14px] leading-[20px] text-[#6f7173]">
        Tap the bookmark on any video and it&rsquo;ll be waiting here when you&rsquo;re ready.
      </p>
      <button
        type="button"
        onClick={onBrowse}
        className="mt-[18px] h-[36px] rounded-[10px] bg-[#1c1c1c] px-[16px] text-[14px] font-medium leading-[21px] text-white transition-colors hover:bg-black active:translate-y-px"
      >
        Templates
      </button>
    </div>
  );
}
