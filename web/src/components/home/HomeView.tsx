"use client";

import { useEffect, useRef, useState } from "react";
import HomeHero from "./HomeHero";
import IdeaCards from "./IdeaCards";
import TemplatesSection from "./templates/TemplatesSection";
import FloatingPromptBar from "./templates/FloatingPromptBar";
import type { VideoSettings } from "@/lib/types";

interface Props {
  onCreate: (prompt: string, settings: VideoSettings) => void;
  onOpenDemo: () => void;
}

const DEFAULT_SETTINGS: VideoSettings = { resolution: "720p", format: "auto" };

export default function HomeView({ onCreate, onOpenDemo }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);

  useEffect(() => {
    const root = scrollRef.current;
    const target = heroRef.current;
    if (!root || !target) return;
    const io = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), {
      root,
      threshold: 0,
    });
    io.observe(target);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={scrollRef} className="bg-studio-grid thin-scroll h-full overflow-y-auto">
      <div ref={heroRef}>
        <HomeHero onCreate={onCreate} />
      </div>
      <IdeaCards onTry={(p) => onCreate(p, DEFAULT_SETTINGS)} onOpenSource={onOpenDemo} />
      <TemplatesSection
        scrollRoot={scrollRef}
        onUseTemplate={(tpl) => onCreate(tpl.prompt, DEFAULT_SETTINGS)}
      />
      <FloatingPromptBar visible={!heroVisible} onSubmit={(p) => onCreate(p, DEFAULT_SETTINGS)} />
      <div className="h-40" />
    </div>
  );
}
