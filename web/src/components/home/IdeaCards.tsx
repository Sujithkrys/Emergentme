"use client";

import { ArrowUpRight, Video } from "lucide-react";
import { IDEAS, IDEAS_SOURCE } from "@/lib/mock-data";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";

export interface IdeaCardsProps {
  /** Start a new project from an idea's text */
  onTry: (prompt: string) => void;
  /** Open the source project the ideas were inspired by */
  onOpenSource: () => void;
}

export default function IdeaCards({ onTry, onOpenSource }: IdeaCardsProps) {
  return (
    <section className="flex flex-col items-center px-6 pt-[64px]">
      <h2 className="flex items-center gap-[5.6px] text-[16px] font-normal leading-[22.4px] tracking-[-0.005em] text-[#212121]">
        Ideas inspired by
        <button
          type="button"
          onClick={onOpenSource}
          className="group flex items-center gap-[4.8px] text-[#0b6be8] transition-colors hover:text-[#0757c2]"
        >
          <Video className="h-[17.6px] w-[17.6px]" strokeWidth={1.75} />
          <span className="underline-offset-4 group-hover:underline">{IDEAS_SOURCE}</span>
        </button>
      </h2>

      <div className="mt-[24.8px] flex flex-wrap justify-center gap-[17.6px]">
        {IDEAS.map((idea) => (
          <article
            key={idea.id}
            className="flex w-[361.6px] gap-[12px] rounded-[12.8px] border border-[#ebebeb] bg-white px-[14.4px] pb-[15.2px] pt-[14.4px] shadow-[0_1px_1.6px_rgba(15,23,42,0.03),0_3.2px_11.2px_-4.8px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_1.6px_3.2px_rgba(15,23,42,0.04),0_8px_19.2px_-6.4px_rgba(15,23,42,0.12)]"
          >
            <MediaPlaceholder media={idea.media} className="h-[104px] w-[104px] shrink-0 rounded-[6.4px]" />
            <div className="flex min-w-0 flex-1 flex-col pt-[1.6px]">
              <p className="line-clamp-3 text-[14.4px] leading-[20px] tracking-[-0.005em] text-[#212121]">
                {idea.text}
              </p>
              <button
                type="button"
                onClick={() => onTry(idea.text)}
                className="mt-auto flex h-[33.6px] w-fit items-center gap-[6.4px] rounded-[8px] border border-[#e5e5e5] bg-white px-[12px] text-[14.4px] text-[#1f1f1f] transition-colors hover:border-[#d4d4d4] hover:bg-[#f7f7f7]"
              >
                Try now
                <ArrowUpRight className="h-[13.6px] w-[13.6px]" strokeWidth={1.9} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
