"use client";

import { ArrowRight } from "lucide-react";

interface Props {
  text: string;
  options: string[];
  /** The option the user picked, once answered */
  answer?: string;
  onAnswer: (option: string) => void;
}

export default function AgentQuestion({ text, options, answer, onAnswer }: Props) {
  return (
    <div className="rounded-[14.4px] border border-[#ebebeb] px-[16.8px] pb-[16.8px] pt-[15.2px] text-[14.8px] leading-[24px] text-[#6f7173]">
      <p className="whitespace-pre-wrap break-words">{text}</p>

      {answer ? (
        <p className="font-medium text-[#212121]">{answer}</p>
      ) : (
        <div className="mt-[11.2px] flex flex-col gap-[6.4px]" role="group" aria-label="Choose an option">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onAnswer(opt)}
              className="group flex w-full items-center justify-between rounded-[9.6px] border border-[#e5e5e5] bg-white px-[12.8px] py-[7.2px] text-left text-[12.8px] leading-[20.8px] text-[#1f2937] shadow-[0_1px_1.6px_rgba(0,0,0,0.03)] transition-colors hover:border-[#d0d0d0] hover:bg-[#f7f7f7]"
            >
              <span>{opt}</span>
              <ArrowRight
                className="h-[12.8px] w-[12.8px] text-[#9ca3af] opacity-0 transition-opacity group-hover:opacity-100"
                strokeWidth={2}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
