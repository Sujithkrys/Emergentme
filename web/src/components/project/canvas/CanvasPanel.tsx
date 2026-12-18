"use client";

import { useCallback, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, History, Image as ImageIcon, Info, Play, X } from "lucide-react";
import type { CanvasSection, Project } from "@/lib/types";
import { ScenesIcon, ScriptIcon, ThinX } from "./icons";
import { versionsFor } from "./data";
import { ToastProvider } from "./shared";
import ScriptSection from "./ScriptSection";
import FramesSection from "./FramesSection";
import ScenesSection from "./ScenesSection";
import VideoSection from "./VideoSection";
import VersionsRail from "./VersionsRail";
import VersionHint from "./VersionHint";
import DetailsModal from "./DetailsModal";

export interface CanvasPanelProps {
  project: Project;
  section: CanvasSection;
  onSectionChange: (section: CanvasSection) => void;
  onClose: () => void;
}

const TABS: { id: CanvasSection; label: string; icon: React.ReactNode }[] = [
  { id: "script", label: "Script", icon: <ScriptIcon className="h-[15px] w-[15px]" strokeWidth={1.7} /> },
  { id: "frames", label: "Frames", icon: <ImageIcon className="h-[15px] w-[15px]" strokeWidth={1.7} /> },
  { id: "scenes", label: "Scenes", icon: <ScenesIcon className="h-[17px] w-[17px]" strokeWidth={1.6} /> },
  { id: "video", label: "Video", icon: <Play className="h-[15px] w-[15px]" strokeWidth={1.7} /> },
];

const HINT_KEY = "mintframe.versionHintDismissed";

function readHintDismissed() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export default function CanvasPanel({ project, section, onSectionChange, onClose }: CanvasPanelProps) {
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(readHintDismissed);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const versions = useMemo(() => versionsFor(project), [project]);
  const [selectedVersion, setSelectedVersion] = useState(project.canvasVersion);
  const [saved, setSaved] = useState<Set<number>>(() => new Set());

  const dismissHint = useCallback(() => {
    setHintDismissed(true);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      /* storage unavailable: hint just reappears next visit */
    }
  }, []);

  const toggleVersions = () => {
    dismissHint();
    setVersionsOpen((o) => !o);
  };

  const toggleSave = (v: number) =>
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });

  const closeDetails = useCallback(() => setDetailsOpen(false), []);

  return (
    <ToastProvider>
      <div className="relative flex h-full min-h-0 flex-col border-t-[0.8px] border-[#ebebeb] bg-[#fafafa]">
        {/* header row */}
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-[8px] bg-[#fafafa] px-[12px] py-[8px] md:h-[56px] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="relative justify-self-start">
            <button
              type="button"
              onClick={toggleVersions}
              aria-expanded={versionsOpen}
              className="relative flex h-[32px] items-center gap-[6px] rounded-[8px] border-[0.8px] border-[#ebebeb] bg-[linear-gradient(#ffffff,#fafafa)] px-[8px] py-[2px] text-[#3b3b3b] shadow-[0_2px_1px_rgba(0,0,0,0.04)] transition hover:bg-[linear-gradient(#ffffff,#f3f3f3)] active:translate-y-px"
            >
              {!hintDismissed && !versionsOpen && (
                <span className="pointer-events-none absolute -right-[11px] -top-[9px] grid h-[20px] w-[20px] place-items-center rounded-full bg-[rgba(26,141,255,0.09)]">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[rgba(26,141,255,0.12)] [animation-duration:2s]" />
                  <span className="relative h-[12px] w-[12px] rounded-full border-[1.5px] border-white bg-[#0050ca]" />
                </span>
              )}
              <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center">
                {versionsOpen ? (
                  <ThinX className="h-[16px] w-[16px]" strokeWidth={1.4} />
                ) : (
                  <History className="h-[16px] w-[16px]" strokeWidth={1.6} />
                )}
              </span>
              <span className="text-[14px] leading-[24px] font-medium tracking-[-0.16px]">
                {versionsOpen ? "Close versions" : `Version ${selectedVersion}`}
              </span>
            </button>
            {!hintDismissed && !versionsOpen && <VersionHint onDismiss={dismissHint} />}
          </div>

          <div
            role="tablist"
            aria-label="Production steps"
            className="order-last col-span-2 grid grid-cols-4 gap-[4px] rounded-[8px] bg-white p-[2px] shadow-[inset_0_0_0_1px_#ebebeb] md:order-none md:col-span-1"
          >
            {TABS.map((t) => {
              const active = t.id === section;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSectionChange(t.id)}
                  className={clsx(
                    "flex h-[32px] min-w-0 items-center justify-center gap-[4px] rounded-[8px] px-[4px] py-[2px] transition-colors md:h-[28px] md:w-[101px] md:px-[8px]",
                    active ? "bg-[#ebebeb] text-[#212121]" : "text-[#6f7173] hover:bg-black/[0.03] hover:text-[#3b3b3b]",
                  )}
                >
                  <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center">{t.icon}</span>
                  <span className="text-[14px] leading-[24px] font-medium">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-[8px] justify-self-end">
            {!versionsOpen && (
              <button
                type="button"
                aria-label="Video details"
                onClick={() => setDetailsOpen(true)}
                className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-full text-[#6f7173] transition hover:bg-black/[0.06] active:scale-95"
              >
                <Info className="h-[20px] w-[20px]" strokeWidth={1.4} />
              </button>
            )}
            <button
              type="button"
              aria-label="Hide panel"
              onClick={onClose}
              className="hidden h-[24px] w-[24px] items-center justify-center rounded-full text-[#6f7173] transition hover:bg-black/[0.06] active:scale-95 lg:inline-flex"
            >
              <X className="h-[14px] w-[14px]" strokeWidth={2} />
            </button>
            {/* Below 1024px the canvas replaces the chat, so closing it reads as going back. */}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-[32px] items-center gap-[2px] rounded-[8px] pl-[4px] pr-[8px] text-[14px] font-medium leading-[24px] text-[#3b3b3b] transition hover:bg-black/[0.06] active:scale-95 lg:hidden"
            >
              <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={1.8} />
              Chat
            </button>
          </div>
        </div>

        {/* body */}
        <div className={clsx("flex min-h-0 flex-1 gap-[12px] px-[12px] pb-[12px]", versionsOpen && "pt-[8px] md:pt-[16px]")}>
          {versionsOpen && (
            <VersionsRail
              versions={versions}
              selected={selectedVersion}
              onSelect={setSelectedVersion}
              saved={saved}
              onToggleSave={toggleSave}
            />
          )}
          <div
            className={clsx(
              "relative isolate min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] border-[0.8px] border-[#ebebeb] bg-white shadow-[0_4px_2px_rgba(0,0,0,0.05)]",
              // On phones the versions list takes the whole width while it is open.
              versionsOpen ? "hidden md:flex" : "flex",
            )}
          >
            {/* dotted canvas */}
            <span className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle,rgba(0,0,0,0.075)_0.9px,transparent_1.2px)] bg-[length:10px_10px] bg-[position:5px_5px]" />
            <div key={section} className="relative z-10 flex h-full min-h-0 flex-col">
              {section === "script" && <ScriptSection script={project.script} />}
              {section === "frames" && <FramesSection groups={project.frames} approved={project.script.approved} />}
              {section === "scenes" && <ScenesSection scenes={project.scenes} approved={project.script.approved} />}
              {section === "video" && <VideoSection videos={project.videos} />}
            </div>
          </div>
        </div>

        {detailsOpen && <DetailsModal project={project} onClose={closeDetails} />}
      </div>
    </ToastProvider>
  );
}
