"use client";

import { useState } from "react";
import DirectorChat from "./chat/DirectorChat";
import CanvasPanel from "./canvas/CanvasPanel";
import CanvasNavCard, { CanvasNavStrip } from "./canvas/CanvasNavCard";
import DetailsModal from "./canvas/DetailsModal";
import { toast } from "@/components/shell/toast";
import { sendMessage } from "@/lib/api";
import { SINGLE_PANE_QUERY, useMediaQuery } from "@/lib/use-media";
import type { CanvasSection, ChatItem, Project } from "@/lib/types";

interface Props {
  project: Project;
  /** true for backend projects: messages go to the director and updates arrive over SSE */
  live?: boolean;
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

export default function ProjectView({ project, live = false, onChange }: Props) {
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [section, setSection] = useState<CanvasSection>("script");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const singlePane = useMediaQuery(SINGLE_PANE_QUERY);

  const openCanvas = (s: CanvasSection) => {
    setSection(s);
    setCanvasOpen(true);
  };

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (live) {
      // Show the message right away; the backend's reply (and SSE) then carries the real chat.
      const before = project;
      onChange({
        ...project,
        chat: [...project.chat, { id: nextId("u"), type: "user", text: trimmed, timestamp: "Just now" }],
      });
      sendMessage(project.id, trimmed)
        .then(onChange)
        .catch((err: unknown) => {
          onChange(before);
          toast(
            err instanceof Error && err.message
              ? `Your director couldn't take that message: ${err.message}`
              : "Your director couldn't take that message. Try again.",
          );
        });
      return;
    }
    onChange({
      ...project,
      chat: [
        ...project.chat,
        { id: nextId("u"), type: "user", text: trimmed, timestamp: "Just now" },
        ...mockReply(trimmed),
      ],
    });
  };

  const highlighted = project.videos.length ? "video" : "script";

  // Phones and tablets show one pane at a time: the chat with a row of steps above it, or the
  // canvas full width.
  if (singlePane) {
    if (canvasOpen) {
      return (
        <div className="h-full min-h-0 bg-[#fafafa]">
          <CanvasPanel
            project={project}
            section={section}
            onSectionChange={setSection}
            onClose={() => setCanvasOpen(false)}
          />
        </div>
      );
    }
    return (
      <div className="relative flex h-full min-h-0 flex-col bg-[#fafafa]">
        <div className="shrink-0 px-3 pt-2">
          <CanvasNavStrip
            title={project.title}
            highlighted={highlighted}
            onOpen={openCanvas}
            onInfo={() => setDetailsOpen(true)}
          />
        </div>
        <div className="min-h-0 flex-1">
          <DirectorChat
            key="wide"
            project={project}
            compact={false}
            onSend={send}
            onAnswer={send}
            onOpenVideo={() => openCanvas("video")}
          />
        </div>
        {detailsOpen && <DetailsModal project={project} onClose={() => setDetailsOpen(false)} />}
      </div>
    );
  }

  if (!canvasOpen) {
    return (
      <div className="relative h-full min-h-0 bg-[#fafafa]">
        <div className="h-full w-full">
          <DirectorChat
            key="wide"
            project={project}
            compact={false}
            onSend={send}
            onAnswer={send}
            onOpenVideo={() => openCanvas("video")}
          />
        </div>
        <div className="absolute right-[16px] top-[24px] z-20">
          <CanvasNavCard
            title={project.title}
            highlighted={highlighted}
            onOpen={openCanvas}
            onInfo={() => setDetailsOpen(true)}
          />
        </div>
        {detailsOpen && <DetailsModal project={project} onClose={() => setDetailsOpen(false)} />}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 bg-[#fafafa]">
      <div className="h-full w-[531px] shrink-0">
        <DirectorChat
          key="compact"
          project={project}
          compact
          onSend={send}
          onAnswer={send}
          onOpenVideo={() => openCanvas("video")}
        />
      </div>
      <div className="h-full w-px shrink-0 bg-[#e6e9eb]" />
      <div className="h-full min-w-0 flex-1">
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
