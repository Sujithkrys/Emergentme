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
    <section className="flex flex-col items-center px-6 pt-[80px]">
      <h2 className="flex items-center gap-[7px] text-[20px] font-normal leading-[28px] tracking-[-0.005em] text-[#212121]">
        Ideas inspired by
        <button
          type="button"
          onClick={onOpenSource}
          className="group flex items-center gap-[6px] text-[#0b6be8] transition-colors hover:text-[#0757c2]"
        >
          <Video className="h-[22px] w-[22px]" strokeWidth={1.75} />
          <span className="underline-offset-4 group-hover:underline">{IDEAS_SOURCE}</span>
        </button>
      </h2>

      <div className="mt-[31px] flex flex-wrap justify-center gap-[22px]">
        {IDEAS.map((idea) => (
          <article
            key={idea.id}
            className="flex w-[452px] gap-[15px] rounded-[16px] border border-[#ebebeb] bg-white px-[18px] pb-[19px] pt-[18px] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_14px_-6px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_2px_4px_rgba(15,23,42,0.04),0_10px_24px_-8px_rgba(15,23,42,0.12)]"
          >
            <MediaPlaceholder media={idea.media} className="h-[130px] w-[130px] shrink-0 rounded-[8px]" />
            <div className="flex min-w-0 flex-1 flex-col pt-[2px]">
              <p className="line-clamp-3 text-[18px] leading-[25px] tracking-[-0.005em] text-[#212121]">
                {idea.text}
              </p>
              <button
                type="button"
                onClick={() => onTry(idea.text)}
                className="mt-auto flex h-[42px] w-fit items-center gap-[8px] rounded-[10px] border border-[#e5e5e5] bg-white px-[15px] text-[18px] text-[#1f1f1f] transition-colors hover:border-[#d4d4d4] hover:bg-[#f7f7f7]"
              >
                Try now
                <ArrowUpRight className="h-[17px] w-[17px]" strokeWidth={1.9} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
