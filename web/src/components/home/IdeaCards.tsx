"use client";

import { IDEAS, IDEAS_SOURCE } from "@/lib/mock-data";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { CameraIcon } from "./hero/icons";

export interface IdeaCardsProps {
  /** Start a new project from an idea's text */
  onTry: (prompt: string) => void;
  /** Open the source project the ideas were inspired by */
  onOpenSource: () => void;
}

function TryArrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M6 4.45s4.6-.36 5.25.29c.65.65.3 5.26.3 5.26M11 5 4.35 11.67"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function IdeaCards({ onTry, onOpenSource }: IdeaCardsProps) {
  return (
    <div className="flex w-full justify-center px-4 pt-10 sm:px-6 sm:pt-[63.5px]">
      <section className="flex w-full max-w-[740px] flex-col items-center gap-6">
        <h2 className="flex flex-wrap items-center justify-center gap-x-1 text-center text-[16px] font-medium leading-6 text-[#212121]">
          Ideas inspired by
          <button
            type="button"
            onClick={onOpenSource}
            aria-label={`Open ${IDEAS_SOURCE}`}
            className="group inline-flex items-center gap-1 text-[#006be8] transition-opacity hover:opacity-80"
          >
            <span className="flex h-5 w-5 items-center justify-center">
              <CameraIcon size={18} />
            </span>
            <span className="underline-offset-[3px] group-hover:underline">{IDEAS_SOURCE}</span>
          </button>
        </h2>

        <ul className="flex w-full flex-col gap-3 sm:flex-row sm:gap-4">
          {IDEAS.map((idea) => (
            <li
              key={idea.id}
              className="flex min-w-0 gap-3 rounded-[12px] sm:flex-1 sm:basis-0 border border-[#ebebeb] bg-white p-[15px] shadow-[0_12px_20px_rgba(0,0,0,0.03)]"
            >
              <span className="block h-[88px] w-[88px] shrink-0 sm:h-[104px] sm:w-[104px] overflow-hidden rounded-[8px] bg-[#dedede]">
                <MediaPlaceholder media={idea.media} className="h-full w-full" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="line-clamp-3 text-[14px] font-medium leading-5 text-[#212121]">{idea.text}</p>
                <button
                  type="button"
                  onClick={() => onTry(idea.text)}
                  aria-label={`Try now: ${idea.text}`}
                  className="flex h-8 w-fit items-center gap-1 rounded-[8px] bg-white px-3 text-[14px] font-medium leading-5 text-[#212121] shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)] transition-colors duration-150 hover:bg-[#f7f7f7] active:translate-y-px"
                >
                  Try now
                  <TryArrow />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
