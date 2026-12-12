"use client";

import { useState } from "react";
import DirectorChat from "./chat/DirectorChat";
import CanvasPanel from "./canvas/CanvasPanel";
import CanvasNavCard from "./canvas/CanvasNavCard";
import type { CanvasSection, ChatItem, Project } from "@/lib/types";

interface Props {
  project: Project;
  onChange: (project: Project) => void;
}

let msgCounter = 0;
const nextId = (p: string) => `${p}-${++msgCounter}`;

/** Mock director reply until the backend agent is connected. */
function mockReply(text: string): ChatItem[] {
  return [
    {
      id: nextId("run"),
      type: "agent-run",
      durationLabel: "4s",
      steps: [
        { id: nextId("st"), kind: "read", label: "Read" },
        { id: nextId("st"), kind: "canvas", label: "Updated the canvas" },
      ],
    },
    {
      id: nextId("txt"),
      type: "agent-text",
      text: `Got it: "${text.length > 80 ? text.slice(0, 80) + "…" : text}". I've noted that in the script. The backend director isn't connected yet, so this is a preview reply.`,
    },
  ];
}

export default function ProjectView({ project, onChange }: Props) {
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [section, setSection] = useState<CanvasSection>("script");

  const openCanvas = (s: CanvasSection) => {
    setSection(s);
    setCanvasOpen(true);
  };

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onChange({
      ...project,
      chat: [
        ...project.chat,
        { id: nextId("u"), type: "user", text: trimmed, timestamp: "Just now" },
        ...mockReply(trimmed),
      ],
    });
  };

  if (!canvasOpen) {
    return (
      <div className="relative flex h-full justify-center bg-[#fafafa]">
        <div className="h-full w-full max-w-[768px]">
          <DirectorChat
            key="wide"
            project={project}
            compact={false}
            onSend={send}
            onAnswer={send}
            onOpenVideo={() => openCanvas("video")}
          />
        </div>
        <div className="absolute right-[19.2px] top-[24px]">
          <CanvasNavCard
            title={project.title}
            highlighted={project.videos.length ? "video" : "script"}
            onOpen={openCanvas}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-[#fafafa]">
      <div className="h-full w-[536px] shrink-0 border-r border-line/70">
        <DirectorChat
          key="compact"
          project={project}
          compact
          onSend={send}
          onAnswer={send}
          onOpenVideo={() => openCanvas("video")}
        />
      </div>
      <div className="min-w-0 flex-1">
        <CanvasPanel
          project={project}
          section={section}
          onSectionChange={setSection}
          onClose={() => setCanvasOpen(false)}
        />
      </div>
    </div>
  );
}
