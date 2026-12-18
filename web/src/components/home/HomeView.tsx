"use client";

import { useEffect, useRef, useState } from "react";
import HomeHero from "./HomeHero";
import IdeaCards from "./IdeaCards";
import TemplatesSection from "./templates/TemplatesSection";
import FloatingPromptBar from "./templates/FloatingPromptBar";
import HomeFooter from "./templates/HomeFooter";
import type { VideoSettings } from "@/lib/types";
import { templateIdFor } from "@/lib/template-ids";
import type { CreateOptions } from "@/components/shell/create";

interface Props {
  onCreate: (prompt: string, settings: VideoSettings, options?: CreateOptions) => void;
  onOpenDemo: () => void;
  /** Open a backend project from "My videos" */
  onOpenProject?: (id: string) => void;
}

const DEFAULT_SETTINGS: VideoSettings = { resolution: "720p", format: "auto" };

/** Faint 56px grid, strongest in the middle of the window and fading out. */
const GRID_MASK =
  "radial-gradient(ellipse 650px 300px at 50% 280px, #000 0%, rgba(0,0,0,0.75) 45%, transparent 100%)";
const GRID_STYLE: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(to right, rgba(0,0,0,0.07) 0.8px, transparent 0.8px), linear-gradient(to bottom, rgba(0,0,0,0.07) 0.8px, transparent 0.8px)",
  backgroundSize: "56px 56px",
  maskImage: GRID_MASK,
  WebkitMaskImage: GRID_MASK,
};

/** Elliptical glow with a Gaussian falloff (radius = 3 sigma). */
function gaussianGlow(rgb: string, alpha: number, rx: number, ry: number, at: string) {
  const stops = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const a = i === 10 ? 0 : alpha * Math.exp(-4.5 * t * t);
    return `rgba(${rgb},${a.toFixed(4)}) ${i * 10}%`;
  });
  return `radial-gradient(ellipse ${rx}px ${ry}px at ${at}, ${stops.join(", ")})`;
}

/** Soft periwinkle glow in the centre + light sky-blue wash towards the bottom-right. */
const GLOW_STYLE: React.CSSProperties = {
  backgroundImage: [
    gaussianGlow("128,152,255", 0.15, 471, 204, "50% 284px"),
    gaussianGlow("128,208,255", 0.15, 570, 290, "right 220px bottom 75px"),
  ].join(", "),
};

export default function HomeView({ onCreate, onOpenDemo, onOpenProject }: Props) {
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
    <div className="relative h-full overflow-hidden bg-white">
      {/* Fixed page background (does not scroll with the content) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0" style={GRID_STYLE} />
        <div className="absolute inset-0" style={GLOW_STYLE} />
      </div>

      <div
        ref={scrollRef}
        data-testid="home-container"
        className="relative h-full overflow-y-scroll overflow-x-hidden"
      >
        <div ref={heroRef}>
          <HomeHero onCreate={onCreate} />
        </div>
        <IdeaCards onTry={(p) => onCreate(p, DEFAULT_SETTINGS)} onOpenSource={onOpenDemo} />
        <TemplatesSection
          scrollRoot={scrollRef}
          onUseTemplate={(tpl) => onCreate(tpl.prompt, DEFAULT_SETTINGS, { templateId: templateIdFor(tpl) })}
          onOpenProject={onOpenProject}
        />
        <HomeFooter
          onKeepCreating={() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
        />
      </div>

      <FloatingPromptBar visible={!heroVisible} onSubmit={(p) => onCreate(p, DEFAULT_SETTINGS)} />
    </div>
  );
}
