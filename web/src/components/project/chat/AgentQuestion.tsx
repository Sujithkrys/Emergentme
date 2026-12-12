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
    <div className="rounded-[18px] border border-[#ebebeb] px-[21px] pb-[21px] pt-[19px] text-[18.5px] leading-[30px] text-[#6f7173]">
      <p className="whitespace-pre-wrap break-words">{text}</p>

      {answer ? (
        <p className="font-medium text-[#212121]">{answer}</p>
      ) : (
        <div className="mt-[14px] flex flex-col gap-[8px]" role="group" aria-label="Choose an option">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onAnswer(opt)}
              className="group flex w-full items-center justify-between rounded-[12px] border border-[#e5e5e5] bg-white px-[16px] py-[9px] text-left text-[16px] leading-[26px] text-[#1f2937] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-[#d0d0d0] hover:bg-[#f7f7f7]"
            >
              <span>{opt}</span>
              <ArrowRight
                className="h-[16px] w-[16px] text-[#9ca3af] opacity-0 transition-opacity group-hover:opacity-100"
                strokeWidth={2}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
