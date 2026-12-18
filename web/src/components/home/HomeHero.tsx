"use client";

import { useState } from "react";
import type { CreateMode, VideoSettings } from "@/lib/types";
import type { CreateOptions } from "@/components/shell/create";
import { BRAND } from "@/config/brand";
import ProjectPicker from "./hero/ProjectPicker";
import ModeTabs from "./hero/ModeTabs";
import PromptBox from "./hero/PromptBox";
import PromoBanner from "./hero/PromoBanner";
import { DEFAULT_MODE, MODES } from "./hero/modes";

export interface HomeHeroProps {
  onCreate: (prompt: string, settings: VideoSettings, options?: CreateOptions) => void;
}

const PROMO_SETTINGS: VideoSettings = { resolution: "1080p", format: "16:9" };

export default function HomeHero({ onCreate }: HomeHeroProps) {
  const [mode, setMode] = useState<CreateMode>(DEFAULT_MODE);
  const modeConfig = MODES.find((m) => m.id === mode) ?? MODES[3];

  return (
    <section className="flex w-full flex-col items-center pt-[max(56px,calc(50dvh-280px))]">
      <div className="flex w-full max-w-[1152px] flex-col items-center">
        <ProjectPicker />

        <div className="flex w-full items-center justify-center">
          <div className="flex flex-col px-6 pb-2 pt-6">
            <h1 className="grid min-h-12 w-full place-items-center py-1 text-center text-[32px] font-medium leading-[40px] tracking-[-1.28px] text-[#212121]">
              {BRAND.heroTitle}
            </h1>
          </div>
        </div>

        <div className="w-full max-w-[820px] px-6 pt-6">
          <div className="rounded-[18px]">
            <ModeTabs active={mode} onChange={setMode} />
            <PromptBox mode={modeConfig} onSubmit={(prompt, settings) => onCreate(prompt, settings, { mode })} />
            <PromoBanner onAction={() => onCreate(BRAND.promo.body, PROMO_SETTINGS, { templateId: "saas-launch" })} />
          </div>
        </div>
      </div>
    </section>
  );
}
