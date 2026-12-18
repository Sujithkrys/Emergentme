"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TopBar from "./TopBar";
import HelpButton from "./HelpButton";
import BuyCreditsModal from "./BuyCreditsModal";
import Toaster, { toast } from "./toast";
import type { CreateOptions } from "./create";
import { BUY_CREDITS_EVENT } from "./data";
import HomeView from "@/components/home/HomeView";
import ProjectView from "@/components/project/ProjectView";
import { DEMO_PROJECT } from "@/lib/mock-data";
import { ApiError, createProject, getProject, subscribeProject } from "@/lib/api";
import { BRAND } from "@/config/brand";
import type { AppTab, Project, VideoSettings } from "@/lib/types";

/** Max simultaneous SSE streams (browsers allow 6 HTTP/1.1 connections per host). */
const MAX_STREAMS = 3;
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

  /** Ids of projects that live in the backend (the rest are local demo projects). */
  const [liveIds, setLiveIds] = useState<ReadonlySet<string>>(() => new Set());
  const creating = useRef(false);

  const openProject = useCallback((project: Project) => {
    const tabId = `tab-${project.id}`;
    setTabs((prev) =>
      prev.some((t) => t.id === tabId)
        ? prev
        : [...prev, { id: tabId, kind: "project", title: project.title, projectId: project.id }],
    );
    setActiveId(tabId);
  }, []);

  const addLiveProject = useCallback(
    (project: Project) => {
      setProjects((prev) => ({ ...prev, [project.id]: project }));
      setLiveIds((prev) => (prev.has(project.id) ? prev : new Set(prev).add(project.id)));
      openProject(project);
    },
    [openProject],
  );

  const handleCreate = useCallback(
    async (prompt: string, settings: VideoSettings, options?: CreateOptions) => {
      const openDemo = () => {
        const project = projectFromPrompt(prompt, settings);
        setProjects((prev) => ({ ...prev, [project.id]: project }));
        openProject(project);
      };
      // Only video creation is backed by the engine; other composer modes keep the demo.
      if (options?.mode && options.mode !== "video") return openDemo();
      if (creating.current) return;
      creating.current = true;
      try {
        addLiveProject(await createProject({ prompt, templateId: options?.templateId ?? null, settings }));
      } catch (err) {
        const offline = !(err instanceof ApiError) || err.status === 0;
        const reason = err instanceof Error ? err.message : "unknown";
        toast(offline ? "Backend offline, showing demo project" : `Backend error (${reason}), showing demo project`);
        openDemo();
      } finally {
        creating.current = false;
      }
    },
    [openProject, addLiveProject],
  );

  const handleOpenProject = useCallback(
    async (id: string) => {
      try {
        addLiveProject(await getProject(id));
      } catch {
        toast("Couldn't open that video. Is the backend running?");
      }
    },
    [addLiveProject],
  );

  // Live updates (SSE) for the active tab plus tabs whose project is still being made; other tabs
  // unsubscribe and catch up when selected (the stream sends the current project first). Locally
  // the API is plain HTTP/1.1, where browsers allow only 6 connections per host, so one stream per
  // open tab would starve ordinary requests.
  const workingKey = useMemo(
    () =>
      [...liveIds]
        .filter((id) => projects[id]?.status === "working")
        .sort()
        .join(","),
    [liveIds, projects],
  );
  const subscriptions = useRef(new Map<string, () => void>());
  useEffect(() => {
    const subs = subscriptions.current;
    const open = tabs.flatMap((t) => (t.kind === "project" && liveIds.has(t.projectId) ? [t] : []));
    const working = new Set(workingKey ? workingKey.split(",") : []);
    const activeProject = open.find((t) => t.id === activeId)?.projectId;
    const ordered = [
      ...(activeProject ? [activeProject] : []),
      ...open.map((t) => t.projectId).filter((id) => id !== activeProject && working.has(id)),
    ];
    const wanted = new Set(ordered.slice(0, MAX_STREAMS));
    for (const [id, off] of subs) {
      if (!wanted.has(id)) {
        off();
        subs.delete(id);
      }
    }
    for (const id of wanted) {
      if (subs.has(id)) continue;
      subs.set(
        id,
        subscribeProject(id, (project) => setProjects((prev) => ({ ...prev, [project.id]: project }))),
      );
    }
  }, [tabs, liveIds, activeId, workingKey]);
  useEffect(() => {
    const subs = subscriptions.current;
    return () => {
      for (const off of subs.values()) off();
      subs.clear();
    };
  }, []);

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

  // Backend projects get their title from the director; keep tab titles in step.
  const shownTabs = useMemo(
    () =>
      tabs.map((t) =>
        t.kind === "project" && projects[t.projectId] && projects[t.projectId].title !== t.title
          ? { ...t, title: projects[t.projectId].title }
          : t,
      ),
    [tabs, projects],
  );
  const active = shownTabs.find((t) => t.id === activeId) ?? HOME_TAB;

  return (
    <div className="isolate flex h-full flex-col">
      <TopBar
        tabs={shownTabs}
        activeId={active.id}
        onSelect={setActiveId}
        onClose={handleClose}
        onNewTab={() => setActiveId("home")}
        onBuyCredits={openBuy}
      />
      <main className="relative min-h-0 flex-1">
        {active.kind === "home" ? (
          <HomeView
            onCreate={(prompt, settings, options) => void handleCreate(prompt, settings, options)}
            onOpenDemo={handleOpenDemo}
            onOpenProject={(id) => void handleOpenProject(id)}
          />
        ) : (
          <ProjectView
            key={active.projectId}
            project={projects[active.projectId]}
            live={liveIds.has(active.projectId)}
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
