"use client";

import { ArrowRight } from "lucide-react";

interface Props {
  text: string;
  options: string[];
  /** The option the user picked, once answered */
  answer?: string;
  onAnswer: (option: string) => void;
}

/** Bordered question card. Answered: the picked option as a plain bold line under the question. */
export default function AgentQuestion({ text, options, answer, onAnswer }: Props) {
  return (
    <div className="mt-4 flex w-full max-w-[512px] flex-col rounded-2xl border-[0.8px] border-[#ebebeb] p-4">
      <dl className="flex flex-col gap-6">
        <div className="flex flex-col">
          <dt className="whitespace-pre-wrap break-words text-[15px] font-[480] leading-6 text-[#6f7173]">{text}</dt>
          {answer ? (
            <dd className="text-[15px] font-medium leading-6 text-[#212121]">{answer}</dd>
          ) : (
            <dd className="mt-3 flex flex-col gap-2" role="group" aria-label="Choose an option">
              {options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onAnswer(opt)}
                  className="group flex w-full items-center justify-between gap-3 rounded-lg border-[0.8px] border-[#ebebeb] bg-white px-3 py-2 text-left text-[15px] font-medium leading-6 text-[#212121] transition-colors hover:border-[#dcdcdc] hover:bg-[#f5f5f5]"
                >
                  <span className="min-w-0">{opt}</span>
                  <ArrowRight
                    className="size-4 shrink-0 text-[#6f7173] opacity-0 transition-opacity group-hover:opacity-100"
                    strokeWidth={1.75}
                  />
                </button>
              ))}
            </dd>
          )}
        </div>
      </dl>
    </div>
  );
}
