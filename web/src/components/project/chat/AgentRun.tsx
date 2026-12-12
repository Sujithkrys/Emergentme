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
      <div className="border-b border-[#eff1f2] pb-[19.2px]">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="group flex h-[19.2px] items-center text-[14px] leading-[19.2px]"
        >
          <Clapperboard className="mr-[9.6px] h-[17.6px] w-[17.6px] text-[#3b3b3b]" strokeWidth={1.6} />
          <span className="text-[#3b3b3b]">{BRAND.agentName}</span>
          <span className="ml-[4px] text-[#6f7173] transition-colors group-hover:text-[#4b5563]">
            Worked for {durationLabel}
          </span>
          {open ? (
            <ChevronDown className="ml-[4.8px] h-[12.8px] w-[12.8px] text-[#4b5563]" strokeWidth={2} />
          ) : (
            <ChevronRight className="ml-[4.8px] h-[12.8px] w-[12.8px] text-[#4b5563]" strokeWidth={2} />
          )}
        </button>
      </div>

      {open && (
        <div className="pt-[12px]">
          {summary && (
            <button
              type="button"
              onClick={() => setStepsOpen((v) => !v)}
              aria-expanded={stepsOpen}
              className="flex h-[32px] w-full min-w-0 items-center text-left text-[14px] text-[#84878a] hover:text-[#4b5563]"
            >
              <span className="flex w-[12.8px] shrink-0 justify-center">
                <ChevronDown
                  className={clsx("h-[12px] w-[12px] transition-transform", !stepsOpen && "-rotate-90")}
                  strokeWidth={2}
                />
              </span>
              <span className="ml-[8px] min-w-0 truncate">{summary}</span>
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
          "group flex h-[32px] items-center text-[14px] text-[#84878a]",
          hasDetail ? "cursor-pointer hover:text-[#374151]" : "cursor-default",
        )}
      >
        <Icon className="h-[12.8px] w-[12.8px] shrink-0 text-[#84878a]" strokeWidth={1.7} />
        <span className="ml-[8px]">{step.label}</span>
        {open ? (
          <ChevronDown className="ml-[6.4px] h-[12px] w-[12px] text-[#84878a]" strokeWidth={2} />
        ) : (
          <ChevronRight className="ml-[6.4px] h-[12px] w-[12px] text-[#84878a]" strokeWidth={2} />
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
    <div className="ml-[6.4px] border-l border-[#eff1f2] pb-[1.6px] pl-[14.4px]">
      <div className="mt-[1.6px] overflow-hidden rounded-[2.4px]">
        <div className="flex h-[32px] items-center justify-between bg-[#dbdee1] pl-[12px] pr-[9.6px]">
          <span className="truncate text-[14px] text-[#84878a]">{title}</span>
          <button
            type="button"
            onClick={() => copy(body)}
            aria-label="Copy"
            className="flex h-[22.4px] w-[22.4px] items-center justify-center rounded-md text-[#6b7280] transition-colors hover:bg-black/5 hover:text-[#374151]"
          >
            {copied ? (
              <Check className="h-[13.6px] w-[13.6px]" strokeWidth={1.8} />
            ) : (
              <Copy className="h-[13.6px] w-[13.6px] -scale-x-100" strokeWidth={1.6} />
            )}
          </button>
        </div>
        <pre className="thin-scroll max-h-[200px] overflow-y-auto bg-[#f6f9fc] px-[12px] pb-[11.2px] pt-[11.2px] font-mono text-[12px] text-[#2b2b2b]">
          {lines.map((line, i) => (
            <div
              key={i}
              className={clsx(
                "whitespace-pre-wrap break-words leading-[24px]",
                i < lines.length - 1 && "mb-[8px]",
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
