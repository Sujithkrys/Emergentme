"use client";

import { Camera, Clapperboard, Languages, Lightbulb, Music2, RectangleVertical, Timer } from "lucide-react";
import type { Script } from "@/lib/types";
import { ScriptIcon } from "./icons";
import { ApprovedBadge, SectionHeader } from "./shared";

function MetaRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-[4px] text-[15px] text-[#2b2f36]">
      {icon}
      {children}
    </span>
  );
}

function Block({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-[8px] text-[18px] font-semibold text-[#6f7173]">
        {icon}
        {label}
      </div>
      <p className="mt-[7px] text-[16px] leading-[25px] text-[#939393]">{children}</p>
    </div>
  );
}

function BeatLine({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <p className="text-[16px] leading-[25px] text-[#939393]">
      <span className="font-semibold text-[#7b7d80]">{label}:</span> {text}
    </p>
  );
}

const metaIcon = "h-[17px] w-[17px] text-[#2b2f36]";

export default function ScriptSection({ script }: { script: Script }) {
  return (
    <div className="mx-auto flex h-full w-[772px] max-w-full flex-col pt-[22px]">
      <SectionHeader
        className="pl-[6px] pr-[4px]"
        icon={<ScriptIcon className="h-[21px] w-[21px]" strokeWidth={1.8} />}
        title="Script"
        right={script.approved ? <ApprovedBadge /> : undefined}
      />

      <div className="thin-scroll mt-[22px] min-h-0 flex-1 overflow-y-auto pb-[20px] pr-[8px]">
        <article className="rounded-[18px] border border-[#ececee] bg-white pb-[6px] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          {/* Title block */}
          <div className="flex items-center gap-[20px] pl-[36px] pr-[28px] pt-[40px]">
            <div className="flex h-[80px] w-[80px] shrink-0 items-center justify-center rounded-[14px] bg-[#e9f1fc] text-[#1677ff]">
              <ScriptIcon className="h-[38px] w-[38px]" strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[20px] font-medium leading-[26px] text-[#1f2329]">{script.title}</h3>
              <div className="mt-[13px] flex flex-col gap-[22px]">
                <div className="flex items-center gap-[22px]">
                  <MetaRow icon={<Timer className={metaIcon} strokeWidth={1.8} />}>~{script.durationSec} s</MetaRow>
                  <MetaRow
                    icon={
                      <RectangleVertical
                        className={`${metaIcon} ${script.orientation === "Landscape" ? "rotate-90" : ""}`}
                        strokeWidth={1.8}
                      />
                    }
                  >
                    {script.orientation}
                  </MetaRow>
                </div>
                <MetaRow icon={<Camera className={metaIcon} strokeWidth={1.8} />}>{script.renderNote}</MetaRow>
                <MetaRow icon={<Languages className={metaIcon} strokeWidth={1.8} />}>{script.language}</MetaRow>
              </div>
            </div>
          </div>

          {/* Concept / Style / Music */}
          <div className="flex flex-col gap-[31px] pl-[51px] pr-[60px] pt-[31px]">
            <Block icon={<Lightbulb className="h-[21px] w-[21px]" strokeWidth={1.7} />} label="Concept">
              {script.concept}
            </Block>
            <Block icon={<ScriptIcon className="h-[21px] w-[21px]" strokeWidth={1.7} />} label="Style">
              {script.style}
            </Block>
            <Block icon={<Music2 className="h-[20px] w-[20px]" strokeWidth={1.7} />} label="Music">
              {script.music}
            </Block>
          </div>

          {/* Beats */}
          <section className="mx-[6px] mt-[27px] rounded-[16px] border border-[#efeff1] bg-white pb-[22px] pl-[26px] pr-[24px] pt-[26px]">
            <div className="flex items-center gap-[8px] text-[18px] font-semibold text-[#6f7173]">
              <Clapperboard className="h-[21px] w-[21px]" strokeWidth={1.7} />
              Scenes
            </div>
            <div className="mt-[22px] flex flex-col gap-[15px]">
              {script.beats.map((b) => (
                <div key={`${b.start}-${b.end}`} className="flex gap-[12px]">
                  <div className="flex w-[106px] shrink-0 items-center gap-[5px] self-start pt-[1px] font-mono text-[14.5px] text-[#6f7173]">
                    <Timer className="h-[17px] w-[17px]" strokeWidth={1.8} />
                    {b.start}-{b.end}s
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-[5px]">
                    <BeatLine label="Visual" text={b.visual} />
                    <BeatLine label="Dialogue" text={b.dialogue} />
                    <BeatLine label="Voiceover" text={b.voiceover} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
