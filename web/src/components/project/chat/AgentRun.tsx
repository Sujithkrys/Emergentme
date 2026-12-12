"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Compass,
  Copy,
  FileText,
  SquareTerminal,
  Video,
  type LucideIcon,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import type { ToolStep, ToolStepKind } from "@/lib/types";
import { useCopy } from "./useCopy";

const STEP_ICON: Record<ToolStepKind, LucideIcon> = {
  skill: Compass,
  read: Compass,
  canvas: Copy,
  file: FileText,
  video: Video,
  audio: Compass,
  bash: SquareTerminal,
  voice: Compass,
  questions: Compass,
};

interface Props {
  durationLabel: string;
  summary?: string;
  steps: ToolStep[];
}

export default function AgentRun({ durationLabel, summary, steps }: Props) {
  // Runs that produced output worth inspecting start open, quick ones start folded.
  const [open, setOpen] = useState(() => Boolean(summary) || steps.some((s) => s.detail));
  const [stepsOpen, setStepsOpen] = useState(true);

  return (
    <div>
      <div className="border-b border-[#eff1f2] pb-[24px]">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="group flex h-[24px] items-center text-[17.5px] leading-[24px]"
        >
          <Clapperboard className="mr-[12px] h-[22px] w-[22px] text-[#3b3b3b]" strokeWidth={1.6} />
          <span className="text-[#3b3b3b]">{BRAND.agentName}</span>
          <span className="ml-[5px] text-[#6f7173] transition-colors group-hover:text-[#4b5563]">
            Worked for {durationLabel}
          </span>
          {open ? (
            <ChevronDown className="ml-[6px] h-[16px] w-[16px] text-[#4b5563]" strokeWidth={2} />
          ) : (
            <ChevronRight className="ml-[6px] h-[16px] w-[16px] text-[#4b5563]" strokeWidth={2} />
          )}
        </button>
      </div>

      {open && (
        <div className="pt-[15px]">
          {summary && (
            <button
              type="button"
              onClick={() => setStepsOpen((v) => !v)}
              aria-expanded={stepsOpen}
              className="flex h-[40px] w-full min-w-0 items-center text-left text-[17.5px] text-[#84878a] hover:text-[#4b5563]"
            >
              <span className="flex w-[16px] shrink-0 justify-center">
                <ChevronDown
                  className={clsx("h-[15px] w-[15px] transition-transform", !stepsOpen && "-rotate-90")}
                  strokeWidth={2}
                />
              </span>
              <span className="ml-[10px] min-w-0 truncate">{summary}</span>
            </button>
          )}
          {stepsOpen && (
            <ul>
              {steps.map((s) => (
                <StepRow key={s.id} step={s} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function StepRow({ step }: { step: ToolStep }) {
  const [open, setOpen] = useState(false);
  const Icon = STEP_ICON[step.kind];
  const hasDetail = Boolean(step.detail);

  return (
    <li>
      <button
        type="button"
        onClick={() => hasDetail && setOpen((v) => !v)}
        aria-expanded={hasDetail ? open : undefined}
        className={clsx(
          "group flex h-[40px] items-center text-[17.5px] text-[#84878a]",
          hasDetail ? "cursor-pointer hover:text-[#374151]" : "cursor-default",
        )}
      >
        <Icon className="h-[16px] w-[16px] shrink-0 text-[#84878a]" strokeWidth={1.7} />
        <span className="ml-[10px]">{step.label}</span>
        {open ? (
          <ChevronDown className="ml-[8px] h-[15px] w-[15px] text-[#84878a]" strokeWidth={2} />
        ) : (
          <ChevronRight className="ml-[8px] h-[15px] w-[15px] text-[#84878a]" strokeWidth={2} />
        )}
      </button>
      {open && step.detail && <DetailBlock title={step.detail.title} body={step.detail.body} />}
    </li>
  );
}

function DetailBlock({ title, body }: { title: string; body: string }) {
  const { copied, copy } = useCopy();
  const lines = body.split("\n");

  return (
    <div className="ml-[8px] border-l border-[#eff1f2] pb-[2px] pl-[18px]">
      <div className="mt-[2px] overflow-hidden rounded-[3px]">
        <div className="flex h-[40px] items-center justify-between bg-[#dbdee1] pl-[15px] pr-[12px]">
          <span className="truncate text-[17.5px] text-[#84878a]">{title}</span>
          <button
            type="button"
            onClick={() => copy(body)}
            aria-label="Copy"
            className="flex h-[28px] w-[28px] items-center justify-center rounded-md text-[#6b7280] transition-colors hover:bg-black/5 hover:text-[#374151]"
          >
            {copied ? (
              <Check className="h-[17px] w-[17px]" strokeWidth={1.8} />
            ) : (
              <Copy className="h-[17px] w-[17px] -scale-x-100" strokeWidth={1.6} />
            )}
          </button>
        </div>
        <pre className="thin-scroll max-h-[250px] overflow-y-auto bg-[#f6f9fc] px-[15px] pb-[14px] pt-[14px] font-mono text-[15px] text-[#2b2b2b]">
          {lines.map((line, i) => (
            <div
              key={i}
              className={clsx(
                "whitespace-pre-wrap break-words leading-[30px]",
                i < lines.length - 1 && "mb-[10px]",
              )}
            >
              {line || " "}
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
