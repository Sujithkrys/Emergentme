"use client";

import { Camera, Clapperboard, Languages, Lightbulb, Music2, RectangleVertical, Timer } from "lucide-react";
import type { Script } from "@/lib/types";
import { ScriptIcon } from "./icons";
import { ApprovedBadge, SectionHeader } from "./shared";

function MetaRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-[3.2px] text-[12px] text-[#2b2f36]">
      {icon}
      {children}
    </span>
  );
}

function Block({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-[6.4px] text-[14.4px] font-semibold text-[#6f7173]">
        {icon}
        {label}
      </div>
      <p className="mt-[5.6px] text-[12.8px] leading-[20px] text-[#939393]">{children}</p>
    </div>
  );
}

function BeatLine({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <p className="text-[12.8px] leading-[20px] text-[#939393]">
      <span className="font-semibold text-[#7b7d80]">{label}:</span> {text}
    </p>
  );
}

const metaIcon = "h-[13.6px] w-[13.6px] text-[#2b2f36]";

export default function ScriptSection({ script }: { script: Script }) {
  return (
    <div className="mx-auto flex h-full w-[617.6px] max-w-full flex-col pt-[17.6px]">
      <SectionHeader
        className="pl-[4.8px] pr-[3.2px]"
        icon={<ScriptIcon className="h-[16.8px] w-[16.8px]" strokeWidth={1.8} />}
        title="Script"
        right={script.approved ? <ApprovedBadge /> : undefined}
      />

      <div className="thin-scroll mt-[17.6px] min-h-0 flex-1 overflow-y-auto pb-[16px] pr-[6.4px]">
        <article className="rounded-[14.4px] border border-[#ececee] bg-white pb-[4.8px] shadow-[0_1px_2.4px_rgba(15,23,42,0.04)]">
          {/* Title block */}
          <div className="flex items-center gap-[16px] pl-[28.8px] pr-[22.4px] pt-[32px]">
            <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[11.2px] bg-[#e9f1fc] text-[#1677ff]">
              <ScriptIcon className="h-[30.4px] w-[30.4px]" strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[16px] font-medium leading-[20.8px] text-[#1f2329]">{script.title}</h3>
              <div className="mt-[10.4px] flex flex-col gap-[17.6px]">
                <div className="flex items-center gap-[17.6px]">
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
          <div className="flex flex-col gap-[24.8px] pl-[40.8px] pr-[48px] pt-[24.8px]">
            <Block icon={<Lightbulb className="h-[16.8px] w-[16.8px]" strokeWidth={1.7} />} label="Concept">
              {script.concept}
            </Block>
            <Block icon={<ScriptIcon className="h-[16.8px] w-[16.8px]" strokeWidth={1.7} />} label="Style">
              {script.style}
            </Block>
            <Block icon={<Music2 className="h-[16px] w-[16px]" strokeWidth={1.7} />} label="Music">
              {script.music}
            </Block>
          </div>

          {/* Beats */}
          <section className="mx-[4.8px] mt-[21.6px] rounded-[12.8px] border border-[#efeff1] bg-white pb-[17.6px] pl-[20.8px] pr-[19.2px] pt-[20.8px]">
            <div className="flex items-center gap-[6.4px] text-[14.4px] font-semibold text-[#6f7173]">
              <Clapperboard className="h-[16.8px] w-[16.8px]" strokeWidth={1.7} />
              Scenes
            </div>
            <div className="mt-[17.6px] flex flex-col gap-[12px]">
              {script.beats.map((b) => (
                <div key={`${b.start}-${b.end}`} className="flex gap-[9.6px]">
                  <div className="flex w-[84.8px] shrink-0 items-center gap-[4px] self-start pt-[1px] font-mono text-[11.6px] text-[#6f7173]">
                    <Timer className="h-[13.6px] w-[13.6px]" strokeWidth={1.8} />
                    {b.start}-{b.end}s
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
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
