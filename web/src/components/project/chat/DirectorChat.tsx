"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { ChatItem, Project } from "@/lib/types";
import UserMessage from "./UserMessage";
import AgentRun from "./AgentRun";
import AgentQuestion from "./AgentQuestion";
import VideoResult from "./VideoResult";
import Composer from "./Composer";
import CreditsBar from "./CreditsBar";

export interface DirectorChatProps {
  project: Project;
  /** true when the canvas panel is open and the chat is a narrow left column */
  compact: boolean;
  onSend: (text: string) => void;
  onAnswer: (option: string) => void;
  /** Open the canvas on the Video section (e.g. clicking a video result card) */
  onOpenVideo: () => void;
}

/** Vertical gap (px) above an item, based on what precedes it. Tuned to the reference layout. */
function gapBefore(prev: ChatItem | undefined, cur: ChatItem): number {
  if (!prev) return 0;
  if (cur.type === "user") return 35;
  if (prev.type === "user") return 46;
  if (prev.type === "agent-run") return 20;
  if (cur.type === "agent-run") return 32;
  if (prev.type === "agent-text" && cur.type === "agent-text") return 15;
  if (cur.type === "video-result") return 21;
  return 28;
}

/**
 * The option a question was answered with: a later user message that matches one of the options,
 * a pick made in this session, or (when the conversation has already moved past it) the first option.
 */
function answerFor(chat: ChatItem[], index: number, picked: Record<string, string>): string | undefined {
  const q = chat[index];
  if (q.type !== "agent-question") return undefined;
  for (let i = index + 1; i < chat.length; i++) {
    const it = chat[i];
    if (it.type === "user" && q.options.includes(it.text.trim())) return it.text.trim();
  }
  if (picked[q.id]) return picked[q.id];
  return index < chat.length - 1 ? q.options[0] : undefined;
}

export default function DirectorChat({ project, compact, onSend, onAnswer, onOpenVideo }: DirectorChatProps) {
  const { chat } = project;
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastLen = useRef(0);
  const prevCompact = useRef(compact);
  /** Whether the view is (or should stay) pinned to the newest message. */
  const pinned = useRef(true);
  /** While a smooth glide to the bottom is running, intermediate scroll positions don't unpin. */
  const glideUntil = useRef(0);
  const [picked, setPicked] = useState<Record<string, string>>({});

  // Keep the newest message in view: jump on mount and on layout switches, glide when messages are added.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const first = lastLen.current === 0;
    const layoutChanged = prevCompact.current !== compact;
    const added = chat.length > lastLen.current;
    if (first || layoutChanged) {
      pinned.current = true;
      glideUntil.current = 0;
      el.scrollTop = el.scrollHeight;
    } else if (added) {
      pinned.current = true;
      glideUntil.current = performance.now() + 700;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    lastLen.current = chat.length;
    prevCompact.current = compact;
  }, [chat.length, compact]);

  // Width changes (canvas opening/closing, window resize) and late layout (fonts, expanding runs)
  // change the content height; stay at the bottom if the reader was there.
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || !content || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!pinned.current) return;
      if (performance.now() < glideUntil.current) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    });
    ro.observe(el);
    ro.observe(content);
    return () => ro.disconnect();
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || performance.now() < glideUntil.current) return;
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  const pad = compact ? "px-[22px]" : "px-[13px]";
  // Message content stops ~12px short of the composer's right edge.
  const listPad = compact ? "pl-[22px] pr-[33px]" : "pl-[13px] pr-[27px]";

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#fafafa]">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        data-chat-scroll
        className={clsx(
          "thin-scroll min-h-0 flex-1 overflow-y-auto pb-[24px]",
          listPad,
          compact ? "pt-[24px]" : "pt-[66px]",
        )}
      >
        <div ref={contentRef}>
        {chat.map((item, i) => (
          <div key={item.id} style={{ marginTop: gapBefore(chat[i - 1], item) }}>
            {item.type === "user" && (
              <UserMessage
                text={item.text}
                attachments={item.attachments}
                timestamp={item.timestamp}
                compact={compact}
              />
            )}
            {item.type === "agent-run" && (
              <AgentRun durationLabel={item.durationLabel} summary={item.summary} steps={item.steps} />
            )}
            {item.type === "agent-text" && <AgentText text={item.text} />}
            {item.type === "agent-question" && (
              <AgentQuestion
                text={item.text}
                options={item.options}
                answer={answerFor(chat, i, picked)}
                onAnswer={(opt) => {
                  setPicked((p) => ({ ...p, [item.id]: opt }));
                  onAnswer(opt);
                }}
              />
            )}
            {item.type === "video-result" && (
              <VideoResult video={item.video} timestamp={item.timestamp} onOpen={onOpenVideo} />
            )}
          </div>
        ))}
        </div>
      </div>

      <div className={clsx("shrink-0 pt-[9px]", pad)}>
        <Composer onSend={onSend} />
      </div>
      <div className={clsx("shrink-0 pt-[12px]", pad)}>
        <CreditsBar credits={project.credits} />
      </div>
    </div>
  );
}

function AgentText({ text }: { text: string }) {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim());
  return (
    <div className="flex flex-col gap-[15px] text-[18.5px] leading-[35px] text-[#212121]">
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-wrap break-words">
          {p}
        </p>
      ))}
    </div>
  );
}
