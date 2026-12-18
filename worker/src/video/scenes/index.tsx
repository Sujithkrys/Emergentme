/** Scene registry: one component per scene type in the contract. */
import React from "react";
import type { Scene, SceneSchedule } from "@mintframe/spec";
import { AgentWorkingScene } from "./AgentWorking";
import { CtaScene } from "./Cta";
import { FeatureDemoScene } from "./FeatureDemo";
import { FeatureGridScene } from "./FeatureGrid";
import { HookScene } from "./Hook";
import { LogoOutroScene } from "./LogoOutro";
import { LogoRevealScene } from "./LogoReveal";
import { ProblemScene } from "./Problem";
import { PromptScene } from "./Prompt";
import { StatScene } from "./Stat";
import { TaglineScene } from "./Tagline";
import { UiShowcaseScene } from "./UiShowcase";

/** Render a scene with its schedule (the schedule must come from scheduleScene for this scene). */
export const SceneSwitch: React.FC<{ scene: Scene; sched: SceneSchedule }> = ({ scene, sched }) => {
  // The discriminant is shared, so each pair is narrowed together.
  switch (scene.type) {
    case "hook":
      return <HookScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "hook" }>} />;
    case "problem":
      return <ProblemScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "problem" }>} />;
    case "logo-reveal":
      return <LogoRevealScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "logo-reveal" }>} />;
    case "prompt":
      return <PromptScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "prompt" }>} />;
    case "agent-working":
      return <AgentWorkingScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "agent-working" }>} />;
    case "ui-showcase":
      return <UiShowcaseScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "ui-showcase" }>} />;
    case "feature-demo":
      return <FeatureDemoScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "feature-demo" }>} />;
    case "feature-grid":
      return <FeatureGridScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "feature-grid" }>} />;
    case "stat":
      return <StatScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "stat" }>} />;
    case "tagline":
      return <TaglineScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "tagline" }>} />;
    case "cta":
      return <CtaScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "cta" }>} />;
    case "logo-outro":
      return <LogoOutroScene scene={scene} sched={sched as Extract<SceneSchedule, { type: "logo-outro" }>} />;
  }
};

export {
  AgentWorkingScene,
  CtaScene,
  FeatureDemoScene,
  FeatureGridScene,
  HookScene,
  LogoOutroScene,
  LogoRevealScene,
  ProblemScene,
  PromptScene,
  StatScene,
  TaglineScene,
  UiShowcaseScene,
};
