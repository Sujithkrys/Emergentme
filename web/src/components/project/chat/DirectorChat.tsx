"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ChatItem, Project } from "@/lib/types";
import UserMessage from "./UserMessage";
import { RunHeader, ToolGroup } from "./AgentRun";
import AgentQuestion from "./AgentQuestion";
import VideoResult from "./VideoResult";
import Markdown from "./Markdown";
import Composer from "./Composer";
import CreditsBar from "./CreditsBar";
import CreditsNotice from "./CreditsNotice";
import { chatWithExtras } from "./data";
import { openBuyCredits } from "@/components/shell/data";

export interface DirectorChatProps {
  project: Project;
  /** true when the canvas panel is open and the chat is a narrow left column */
  compact: boolean;
  onSend: (text: string) => void;
  onAnswer: (option: string) => void;
  /** Open the canvas on the Video section (e.g. clicking a video result card) */
  onOpenVideo: () => void;
}

type UserItem = Extract<ChatItem, { type: "user" }>;
type RunItem = Extract<ChatItem, { type: "agent-run" }>;
type AgentItem = Exclude<ChatItem, UserItem | RunItem>;

/** A user turn, or one director turn: an optional run header followed by its replies. */
type Block =
  | { kind: "user"; id: string; item: UserItem }
  | { kind: "agent"; id: string; run?: RunItem; items: { item: AgentItem; index: number }[] };

function toBlocks(chat: ChatItem[]): Block[] {
  const blocks: Block[] = [];
  chat.forEach((item, index) => {
    if (item.type === "user") {
      blocks.push({ kind: "user", id: item.id, item });
    } else if (item.type === "agent-run") {
      blocks.push({ kind: "agent", id: item.id, run: item, items: [] });
    } else {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === "agent") last.items.push({ item, index });
      else blocks.push({ kind: "agent", id: item.id, items: [{ item, index }] });
    }
  });
  return blocks;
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
  const chat = useMemo(() => chatWithExtras(project), [project]);
  const blocks = useMemo(() => toBlocks(chat), [chat]);
  const latestVideoId = useMemo(() => {
    for (let i = chat.length - 1; i >= 0; i--) if (chat[i].type === "video-result") return chat[i].id;
    return undefined;
  }, [chat]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastLen = useRef(0);
  const prevCompact = useRef(compact);
  /** Whether the view is (or should stay) pinned to the newest message. */
  const pinned = useRef(true);
  /** While a smooth glide to the bottom is running, intermediate scroll positions don't unpin. */
  const glideUntil = useRef(0);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const { toast, notify } = useToast();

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

  // Width changes (canvas opening/closing, window resize) and late layout (fonts) change the content
  // height; stay at the bottom if the reader was there.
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
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
  };

  // Opening runs or step details is the reader exploring: don't yank them back to the bottom.
  const unpin = () => {
    pinned.current = false;
  };

  const buyCredits = openBuyCredits;
  const working = project.status === "working";
  const outOfCredits = project.credits <= 0;
  const lastAgentBlock = blocks.length > 0 && blocks[blocks.length - 1].kind === "agent";

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#fafafa]">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        data-chat-scroll
        className="thin-scroll min-h-0 flex-1 overflow-y-auto pt-4 md:pt-[52px]"
      >
        <div className="relative flex min-h-full flex-col">
          <div
            ref={contentRef}
            onClickCapture={unpin}
            className="mx-auto flex w-full max-w-[768px] flex-col gap-6 px-4 pb-8"
          >
            {blocks.map((b, bi) =>
              b.kind === "user" ? (
                <UserMessage
                  key={b.id}
                  text={b.item.text}
                  attachments={b.item.attachments}
                  timestamp={b.item.timestamp}
                />
              ) : (
                <AgentBlock
                  key={b.id}
                  run={b.run}
                  defaultOpen={bi === blocks.length - 1}
                  working={working && bi === blocks.length - 1}
                >
                  {b.items.map(({ item, index }) => {
                    if (item.type === "agent-text") return <Markdown key={item.id} text={item.text} />;
                    if (item.type === "agent-question")
                      return (
                        <AgentQuestion
                          key={item.id}
                          text={item.text}
                          options={item.options}
                          answer={answerFor(chat, index, picked)}
                          onAnswer={(opt) => {
                            setPicked((p) => ({ ...p, [item.id]: opt }));
                            onAnswer(opt);
                          }}
                        />
                      );
                    return (
                      <VideoResult
                        key={item.id}
                        video={item.video}
                        timestamp={item.timestamp}
                        latest={item.id === latestVideoId}
                        onOpen={onOpenVideo}
                        notify={notify}
                      />
                    );
                  })}
                  {outOfCredits && bi === blocks.length - 1 && (
                    <CreditsNotice credits={project.credits} onBuy={buyCredits} />
                  )}
                </AgentBlock>
              ),
            )}
            {outOfCredits && !lastAgentBlock && blocks.length > 0 && (
              <CreditsNotice credits={project.credits} onBuy={buyCredits} />
            )}
            <div className="h-2" />
          </div>
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[161px] z-30 flex justify-center px-4">
          <div
            key={toast.key}
            role="status"
            className="max-w-full rounded-full border-[0.8px] border-[#ebebeb] bg-white px-3 py-1 text-[12px] font-[480] leading-5 text-[#3b3b3b] shadow-[0_4px_12px_rgba(0,0,0,0.15)]"
          >
            {toast.message}
          </div>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[780px] shrink-0 flex-col gap-2 px-4 pt-2">
        <Composer onSend={onSend} notify={notify} />
        <CreditsBar credits={project.credits} onBuy={buyCredits} />
      </div>
    </div>
  );
}

/** A director turn. The newest turn starts expanded, like the reference. */
function AgentBlock({
  run,
  defaultOpen,
  working = false,
  children,
}: {
  run?: RunItem;
  defaultOpen: boolean;
  /** The backend is still running this turn: its tool steps are shown as they arrive */
  working?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const hasTools = Boolean(run && run.steps.length > 0);

  return (
    <div className="flex w-full flex-col items-stretch gap-4 self-start">
      {run && <RunHeader durationLabel={run.durationLabel} open={open} onToggle={() => setOpen((v) => !v)} />}
      {hasTools && <div aria-hidden className="h-0 w-full border-t-[0.8px] border-[#eff1f2]" />}
      {run && hasTools && open && <ToolGroup summary={run.summary} steps={run.steps} defaultOpen={working} />}
      {children}
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const notify = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  return { toast, notify };
}
