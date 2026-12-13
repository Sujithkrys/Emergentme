"use client";

import { Camera, Clapperboard, Languages, Lightbulb, Music2, RectangleVertical, Timer } from "lucide-react";
import type { Script } from "@/lib/types";
import { ScriptIcon } from "./icons";
import { ApprovedBadge, SectionHeading } from "./shared";

function Chip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[20px] min-w-0 max-w-full items-center gap-[2px] rounded-full text-[#3b3b3b]">
      <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center">{icon}</span>
      <span className="truncate text-[12px] leading-[20px] font-normal">{children}</span>
    </span>
  );
}

function Block({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-[4px] py-[12px]">
      <div className="flex items-center gap-[4px] text-[#6f7173]">
        <span className="flex h-[20px] w-[20px] items-center justify-center">{icon}</span>
        <h3 className="text-[14px] leading-[24px] font-[620]">{label}</h3>
      </div>
      <div className="text-[13px] leading-[20px] font-normal text-[#939393]">{children}</div>
    </section>
  );
}

function BeatLine({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <span className="whitespace-pre-line text-[13px] leading-[20px] font-normal text-[#939393]">
      <span className="font-medium">{label}:</span> {text}
    </span>
  );
}

const chipIcon = "h-[16px] w-[16px]";

export default function ScriptSection({ script }: { script: Script }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mx-auto w-[648px] max-w-full">
        <SectionHeading
          icon={<ScriptIcon className="h-[17px] w-[17px]" strokeWidth={1.6} />}
          title="Script"
          right={script.approved ? <ApprovedBadge /> : undefined}
        />
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto h-full w-[648px] max-w-full p-[16px]">
          <div className="thin-scroll h-full w-full overflow-y-auto">
            <article className="flex min-h-full flex-col overflow-hidden rounded-[16px] border-[0.8px] border-[#ebebeb] bg-[linear-gradient(#fafafa_0%,#f4f9fe_100%)] px-[40px] pb-[8px] pt-[30px]">
              {/* header */}
              <div className="-ml-[12px] -mr-[10px] mb-[12px] flex items-center gap-[16px]">
                <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] border-[0.8px] border-[#ebebeb] bg-[rgba(26,141,255,0.09)] text-[#0051cc]">
                  <ScriptIcon className="h-[32px] w-[32px]" strokeWidth={1.5} />
                </div>
                <div className="flex min-w-0 flex-col gap-[8px]">
                  <h2 className="truncate text-[16px] leading-[24px] font-medium tracking-[-0.16px] text-[#212121]">{script.title}</h2>
                  <div className="flex flex-wrap gap-[16px]">
                    <Chip icon={<Timer className={chipIcon} strokeWidth={1.6} />}>~{script.durationSec} s</Chip>
                    <Chip
                      icon={
                        <RectangleVertical
                          className={`${chipIcon} ${script.orientation === "Landscape" ? "rotate-90" : ""}`}
                          strokeWidth={1.6}
                        />
                      }
                    >
                      {script.orientation}
                    </Chip>
                    <Chip icon={<Camera className={chipIcon} strokeWidth={1.6} />}>{script.renderNote}</Chip>
                    <Chip icon={<Languages className={chipIcon} strokeWidth={1.6} />}>{script.language}</Chip>
                  </div>
                </div>
              </div>

              <Block icon={<Lightbulb className="h-[20px] w-[20px]" strokeWidth={1.4} />} label="Concept">
                {script.concept}
              </Block>
              <Block icon={<ScriptIcon className="h-[20px] w-[20px]" strokeWidth={1.4} />} label="Style">
                {script.style}
              </Block>
              <Block icon={<Music2 className="h-[18px] w-[18px]" strokeWidth={1.4} />} label="Music">
                {script.music}
              </Block>

              {/* scene table */}
              <section className="-mx-[36px] mt-[10px] flex flex-col gap-[20px] rounded-[20px] border-[0.8px] border-[rgba(26,141,255,0.09)] bg-white p-[20px]">
                <div className="flex items-center gap-[4px] text-[#6f7173]">
                  <Clapperboard className="h-[20px] w-[20px]" strokeWidth={1.4} />
                  <h3 className="text-[14px] leading-[24px] font-[620]">Scenes</h3>
                </div>
                <div className="flex flex-col gap-[12px]">
                  {script.beats.map((b) => (
                    <div key={`${b.start}-${b.end}`} className="grid grid-cols-[80px_minmax(0,1fr)] gap-[16px]">
                      <span className="flex items-start gap-[4px] whitespace-nowrap text-[12px] leading-[20px] font-[480] text-[#6f7173] tabular-nums">
                        <Timer className="mt-[2px] h-[14px] w-[14px] shrink-0" strokeWidth={1.6} />
                        {b.start}-{b.end}s
                      </span>
                      <div className="flex min-w-0 flex-col gap-[4px]">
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
      </div>
    </div>
  );
}
