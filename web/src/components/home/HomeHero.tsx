"use client";

import { useMemo, useState } from "react";
import type { CreateMode, VideoSettings } from "@/lib/types";
import { BRAND } from "@/config/brand";
import ProjectPicker from "./hero/ProjectPicker";
import ModeTabs from "./hero/ModeTabs";
import PromptBox from "./hero/PromptBox";
import PromoBanner from "./hero/PromoBanner";
import { DEFAULT_MODE, MODES } from "./hero/modes";

export interface HomeHeroProps {
  onCreate: (prompt: string, settings: VideoSettings) => void;
}

const PROMO_SETTINGS: VideoSettings = { resolution: "1080p", format: "16:9" };

export default function HomeHero({ onCreate }: HomeHeroProps) {
  const [mode, setMode] = useState<CreateMode>(DEFAULT_MODE);
  const modeConfig = useMemo(() => MODES.find((m) => m.id === mode) ?? MODES[3], [mode]);

  return (
    <section className="flex flex-col items-center px-6 pt-[85.6px]">
      <ProjectPicker />

      <h1 className="mt-[28.8px] text-center text-[32px] font-medium leading-[38.4px] tracking-[-0.045em] text-[#212121]">
        {BRAND.heroTitle}
      </h1>

      <div className="mt-[36.8px] w-full max-w-[780px]">
        <ModeTabs active={mode} onChange={setMode} />
        <PromptBox mode={modeConfig} onSubmit={onCreate} />
        <PromoBanner onAction={() => onCreate(BRAND.promo.body, PROMO_SETTINGS)} />
      </div>
    </section>
  );
}
