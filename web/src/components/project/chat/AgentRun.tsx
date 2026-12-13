"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import { BRAND } from "@/config/brand";
import type { ToolStep, ToolStepKind } from "@/lib/types";
import { useCopy } from "./useCopy";
import { codeFont } from "./fonts";
import { stepDetail, summarizeSteps } from "./data";
import {
  ChevronSmall,
  ClapperIcon,
  CopyIcon,
  ToolCanvasIcon,
  ToolCompassIcon,
  ToolFileIcon,
  ToolTerminalIcon,
  ToolVideoIcon,
} from "./icons";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const STEP_ICON: Record<ToolStepKind, Icon> = {
  skill: ToolCompassIcon,
  read: ToolCompassIcon,
  canvas: ToolCanvasIcon,
  file: ToolFileIcon,
  video: ToolVideoIcon,
  audio: ToolCompassIcon,
  bash: ToolTerminalIcon,
  voice: ToolCompassIcon,
  questions: ToolCompassIcon,
};

/** "[clapperboard] Director  Worked for 1m 2s >" — toggles the run's tool calls. */
export function RunHeader({
  durationLabel,
  open,
  onToggle,
}: {
  durationLabel: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="group inline-flex items-center self-start rounded border-0 bg-transparent p-0 leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a8dff]"
    >
      <span className="inline-flex items-center gap-2">
        <ClapperIcon className="size-5 shrink-0 text-[#212121]" />
        <span className="inline-flex items-center gap-1">
          <span className="whitespace-nowrap text-sm leading-6 text-[#3b3b3b]">{BRAND.agentName}</span>
          <span className="whitespace-nowrap text-sm leading-6 text-[#6f7173]">
            Worked for {durationLabel}
          </span>
          <ChevronSmall
            className={clsx(
              "size-4 shrink-0 text-[#6f7173] transition-transform duration-150",
              open && "rotate-90",
            )}
          />
        </span>
      </span>
    </button>
  );
}

/** Summary row ("Explored 2 files, Ran 4 commands, …") that expands into the list of tool calls. */
export function ToolGroup({ summary, steps }: { summary?: string; steps: ToolStep[] }) {
  const [open, setOpen] = useState(false);
  const label = summary || summarizeSteps(steps);
  // Like the reference, the collapsed group shows the icon of its most recent tool call.
  const LeadIcon = STEP_ICON[steps[steps.length - 1]?.kind ?? "skill"];

  return (
    <div className="flex w-full max-w-full flex-col items-stretch self-stretch">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex min-h-6 max-w-full items-center gap-1.5 text-sm font-medium leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a8dff]"
      >
        <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
          <LeadIcon
            className={clsx(
              "absolute size-4 text-[#84878a] transition-opacity",
              open ? "opacity-0" : "opacity-100 group-hover:opacity-0",
            )}
          />
          <ChevronSmall
            className={clsx(
              "absolute size-4 transition-[opacity,transform] duration-150",
              "text-[#84878a] group-hover:text-[#222222]",
              open ? "rotate-90 opacity-100" : "opacity-0 group-hover:opacity-100",
            )}
          />
        </span>
        <span className="min-w-0 truncate text-[#84878a] transition-colors group-hover:text-[#222222]">
          {label}
        </span>
      </button>

      {open && (
        <div className="flex w-full max-w-full flex-col items-stretch">
          {steps.map((s) => (
            <div key={s.id} className="flex w-full max-w-full flex-col items-stretch">
              <Connector className="h-2" />
              <StepRow step={s} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StepRow({ step }: { step: ToolStep }) {
  const [open, setOpen] = useState(false);
  const Icon = STEP_ICON[step.kind];

  return (
    <div className="flex w-full max-w-full flex-col items-start">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={step.label}
        className="group flex min-h-6 max-w-full items-center gap-1.5 self-start text-sm font-medium leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a8dff]"
      >
        <Icon className="size-4 shrink-0 text-[#84878a] transition-colors group-hover:text-[#222222]" />
        <span className="min-w-0 truncate text-left text-[#84878a] transition-colors group-hover:text-[#222222]">
          {step.label}
        </span>
        <ChevronSmall
          className={clsx(
            "size-4 shrink-0 text-[#84878a] transition-[transform,color] duration-150 group-hover:text-[#222222]",
            open && "rotate-90",
          )}
        />
      </button>
      {open && <StepDetail {...stepDetail(step)} />}
    </div>
  );
}

function StepDetail({ title, body }: { title: string; body: string }) {
  const { copied, copy } = useCopy();
  const lines = body.split("\n");

  return (
    <div className="flex w-full max-w-full gap-1.5 pt-1">
      <Connector className="self-stretch" />
      <div className="min-w-0 flex-1">
        <div className="flex w-full flex-col items-start overflow-clip rounded-lg border-[0.8px] border-[#eff1f2] bg-[#f6f9fc]">
          <div className="flex h-8 w-full items-center justify-between bg-[#dbdee1] py-1.5 pl-3 pr-1.5">
            <span className="truncate text-sm font-medium leading-4 text-[#84878a]">{title}</span>
            <button
              type="button"
              onClick={() => copy(body)}
              aria-label="Copy to clipboard"
              title={copied ? "Copied" : "Copy to clipboard"}
              className="group relative inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6f7173] transition-colors duration-200 hover:text-[#212121]"
            >
              <span className="pointer-events-none absolute inset-px rounded-[inherit] bg-[#ebebeb] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
              <span className="relative flex items-center justify-center">
                {copied ? <Check className="size-4" strokeWidth={1.6} /> : <CopyIcon className="size-4" />}
              </span>
            </button>
          </div>
          <pre
            className={clsx(
              "thin-scroll flex max-h-[200px] w-full flex-col items-start gap-2 overflow-y-auto whitespace-pre-wrap break-words p-3 text-[12px] font-medium leading-6",
              codeFont.className,
            )}
          >
            {lines.map((line, i) => (
              <span key={i} className="w-full text-[#3a3a3a]">
                {line || " "}
              </span>
            ))}
          </pre>
        </div>
      </div>
    </div>
  );
}

/** 16px-wide column with the thin vertical rule that links tool-call icons. */
function Connector({ className }: { className?: string }) {
  return (
    <div aria-hidden className={clsx("flex w-4 shrink-0 justify-center", className)}>
      <div className="h-full w-[0.8px] bg-[#eff1f2]" />
    </div>
  );
}
