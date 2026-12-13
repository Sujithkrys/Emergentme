"use client";

import { useCallback, useEffect, useState } from "react";
import TopBar from "./TopBar";
import HelpButton from "./HelpButton";
import BuyCreditsModal from "./BuyCreditsModal";
import Toaster from "./toast";
import { BUY_CREDITS_EVENT } from "./data";
import HomeView from "@/components/home/HomeView";
import ProjectView from "@/components/project/ProjectView";
import { DEMO_PROJECT } from "@/lib/mock-data";
import { BRAND } from "@/config/brand";
import type { AppTab, Project, VideoSettings } from "@/lib/types";

const HOME_TAB: AppTab = { id: "home", kind: "home", title: "Home" };

let projectCounter = 0;

function projectFromPrompt(prompt: string, settings: VideoSettings): Project {
  projectCounter += 1;
  const id = `p-${projectCounter}`;
  const title = prompt.length > 28 ? `${prompt.slice(0, 28).trim()}…` : prompt || "Untitled video";
  return {
    ...DEMO_PROJECT,
    id,
    title,
    credits: 25,
    canvasVersion: 1,
    script: { ...DEMO_PROJECT.script, approved: false },
    chat: [
      {
        id: `${id}-u1`,
        type: "user",
        text: `${prompt}\n\n(${settings.resolution.toUpperCase()} · ${settings.format === "auto" ? "Auto format" : settings.format})`,
        timestamp: "Just now",
      },
      {
        id: `${id}-r1`,
        type: "agent-run",
        durationLabel: "3s",
        steps: [
          { id: `${id}-s1`, kind: "skill", label: "Load skill" },
          { id: `${id}-s2`, kind: "canvas", label: "Updated the canvas" },
        ],
      },
      { id: `${id}-a1`, type: "agent-text", text: BRAND.welcome },
      {
        id: `${id}-q1`,
        type: "agent-question",
        text: "Before I write the script, what should this video lead with?",
        options: ["The product reveal", "A customer story", "A bold offer"],
      },
    ],
  };
}

export default function AppShell() {
  const [projects, setProjects] = useState<Record<string, Project>>({
    [DEMO_PROJECT.id]: DEMO_PROJECT,
  });
  const [tabs, setTabs] = useState<AppTab[]>([
    HOME_TAB,
    { id: `tab-${DEMO_PROJECT.id}`, kind: "project", title: DEMO_PROJECT.title, projectId: DEMO_PROJECT.id },
  ]);
  const [activeId, setActiveId] = useState<string>("home");
  const [buyOpen, setBuyOpen] = useState(false);
  const openBuy = useCallback(() => setBuyOpen(true), []);
  const closeBuy = useCallback(() => setBuyOpen(false), []);

  // Other areas can open the Purchase Credits modal via openBuyCredits() from ./data.
  useEffect(() => {
    window.addEventListener(BUY_CREDITS_EVENT, openBuy);
    return () => window.removeEventListener(BUY_CREDITS_EVENT, openBuy);
  }, [openBuy]);

  const openProject = useCallback((project: Project) => {
    const tabId = `tab-${project.id}`;
    setTabs((prev) =>
      prev.some((t) => t.id === tabId)
        ? prev
        : [...prev, { id: tabId, kind: "project", title: project.title, projectId: project.id }],
    );
    setActiveId(tabId);
  }, []);

  const handleCreate = useCallback(
    (prompt: string, settings: VideoSettings) => {
      const project = projectFromPrompt(prompt, settings);
      setProjects((prev) => ({ ...prev, [project.id]: project }));
      openProject(project);
    },
    [openProject],
  );

  const handleOpenDemo = useCallback(() => openProject(DEMO_PROJECT), [openProject]);

  const handleClose = useCallback(
    (id: string) => {
      setTabs((prev) => prev.filter((t) => t.id !== id));
      setActiveId((cur) => (cur === id ? "home" : cur));
    },
    [],
  );

  const updateProject = useCallback((project: Project) => {
    setProjects((prev) => ({ ...prev, [project.id]: project }));
  }, []);

  const active = tabs.find((t) => t.id === activeId) ?? HOME_TAB;

  return (
    <div className="isolate flex h-full flex-col">
      <TopBar
        tabs={tabs}
        activeId={active.id}
        onSelect={setActiveId}
        onClose={handleClose}
        onNewTab={() => setActiveId("home")}
        onBuyCredits={openBuy}
      />
      <main className="relative min-h-0 flex-1">
        {active.kind === "home" ? (
          <HomeView onCreate={handleCreate} onOpenDemo={handleOpenDemo} />
        ) : (
          <ProjectView
            key={active.projectId}
            project={projects[active.projectId]}
            onChange={updateProject}
          />
        )}
      </main>
      <HelpButton />
      {buyOpen && <BuyCreditsModal open onClose={closeBuy} />}
      <Toaster />
    </div>
  );
}
