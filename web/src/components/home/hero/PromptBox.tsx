"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import clsx from "clsx";
import { Image as ImageIcon, Link2, Music, X } from "lucide-react";
import type { ReferenceKind, VideoSettings } from "@/lib/types";
import type { ModeConfig } from "./modes";
import { DEFAULT_AGENT, FORMATS, RESOLUTIONS, type AgentId } from "./data";
import { AspectIcon, CameraIcon, ChevronSmallDown, MicIcon, PlusIcon, SendArrow, WindowIcon } from "./icons";
import SettingsPopover from "./SettingsPopover";
import AddMenu, { type AddMenuView } from "./AddMenu";
import AnchoredPortal from "./AnchoredPortal";
import { useDismiss } from "./useDismiss";

type ChipIcon = ComponentType<{ className?: string }>;

const LucideImage: ChipIcon = ({ className }) => (
  <ImageIcon className={className} size={16} strokeWidth={1.25} absoluteStrokeWidth />
);
const LucideMusic: ChipIcon = ({ className }) => (
  <Music className={className} size={16} strokeWidth={1.25} absoluteStrokeWidth />
);
const LucideLink: ChipIcon = ({ className }) => (
  <Link2 className={className} size={16} strokeWidth={1.25} absoluteStrokeWidth />
);
const SmallCamera: ChipIcon = ({ className }) => <CameraIcon size={16} className={className} />;

const REFERENCE_META: Record<ReferenceKind, { label: string; icon: ChipIcon; accept?: string }> = {
  project: { label: "Project", icon: WindowIcon },
  video: { label: "Video", icon: SmallCamera, accept: "video/*" },
  image: { label: "Image", icon: LucideImage, accept: "image/*" },
  audio: { label: "Audio", icon: LucideMusic, accept: "audio/*" },
  url: { label: "URL", icon: LucideLink },
};

interface Attachment {
  id: string;
  kind: ReferenceKind;
  name: string;
}

interface Props {
  mode: ModeConfig;
  onSubmit: (prompt: string, settings: VideoSettings) => void;
}

const MAX_TEXTAREA = 240;

/** Rounded-rect dashed outline drawn in SVG so the dash rhythm matches the design. */
function DashedOutline() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      <rect
        x="0.5"
        y="0.5"
        rx="11.5"
        width="calc(100% - 1px)"
        height="calc(100% - 1px)"
        fill="none"
        stroke="rgba(0,0,0,0.16)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
    </svg>
  );
}

function settingsLabel(s: VideoSettings) {
  const parts: string[] = [];
  if (s.resolution !== "auto") parts.push(RESOLUTIONS.find((r) => r.id === s.resolution)?.label ?? "");
  if (s.format !== "auto") {
    const f = FORMATS.find((x) => x.id === s.format);
    parts.push(f?.ratio ?? f?.label ?? "");
  }
  return parts.length ? parts.join(" · ") : "Adaptive";
}

export default function PromptBox({ mode, onSubmit }: Props) {
  const [text, setText] = useState("");
  const [settings, setSettings] = useState<VideoSettings>({ resolution: "auto", format: "auto" });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuView, setMenuView] = useState<AddMenuView | null>(null);
  const [agent, setAgent] = useState<AgentId>(DEFAULT_AGENT);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingKind = useRef<ReferenceKind>("image");
  const settingsRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuLayerRef = useRef<HTMLDivElement>(null);
  const settingsLayerRef = useRef<HTMLDivElement>(null);
  const projectChipRef = useRef<HTMLButtonElement>(null);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  useDismiss(settingsRef, settingsOpen, closeSettings, settingsLayerRef);

  const closeMenu = useCallback(() => setMenuView(null), []);
  useDismiss(menuRef, menuView !== null, closeMenu, projectChipRef, menuLayerRef);

  // Focus the composer on first paint, like a search box.
  useEffect(() => {
    textareaRef.current?.focus({ preventScroll: true });
  }, []);

  // Auto-grow the textarea with its content.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA)}px`;
  }, [text]);

  const canSend = text.trim().length > 0;

  const submit = () => {
    const prompt = text.trim();
    if (!prompt) return;
    onSubmit(prompt, settings);
    setText("");
    setAttachments([]);
  };

  const addAttachment = (kind: ReferenceKind, name: string) => {
    setAttachments((list) => [...list, { id: `${kind}-${Date.now()}-${list.length}`, kind, name }]);
  };

  const focusEnd = () =>
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });

  const openFilePicker = (accept: string, kind: ReferenceKind) => {
    pendingKind.current = kind;
    if (fileRef.current) {
      fileRef.current.accept = accept;
      fileRef.current.click();
    }
  };

  const onReference = (kind: ReferenceKind) => {
    const meta = REFERENCE_META[kind];
    if (meta.accept) {
      openFilePicker(meta.accept, kind);
      return;
    }
    if (kind === "project") {
      setSettingsOpen(false);
      setMenuView((v) => (v === "apps" ? null : "apps"));
      return;
    }
    if (kind === "url") {
      setText((t) => (t ? `${t} https://` : "https://"));
      focusEnd();
    }
  };

  const onFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      const kind: ReferenceKind = f.type.startsWith("video")
        ? "video"
        : f.type.startsWith("audio")
          ? "audio"
          : f.type.startsWith("image")
            ? "image"
            : pendingKind.current;
      addAttachment(kind, f.name);
    });
    if (fileRef.current) fileRef.current.value = "";
    textareaRef.current?.focus();
  };

  const menuOpen = menuView !== null;
  // The app/website list is tall, so it always opens upward; the short menus open below.
  const menuAbove = menuView === "apps";

  return (
    <div className="relative z-[3] rounded-[21.5px] border border-[#3b3b3b] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-16px_rgba(0,0,0,0.14)]">
      <div className="relative z-[1] flex w-full flex-col justify-between rounded-[20px] bg-white pb-[2.4px]">
        {/* text area + inline placeholder */}
        <div className="relative grid min-h-[102px] grid-cols-1">
          <textarea
            ref={textareaRef}
            value={text}
            rows={1}
            aria-label={mode.placeholder}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            className="thin-scroll relative col-start-1 row-start-1 block min-h-[100px] w-full resize-none rounded-t-[12px] bg-transparent p-4 text-[14px] leading-6 text-[#2e3133] caret-[#212121] outline-none"
          />
          {!text && (
            <div className="pointer-events-none absolute left-4 right-4 top-4 flex flex-wrap items-center gap-2">
              <span className="relative -top-px text-[14px] leading-6 text-[rgba(33,33,33,0.46)]">{mode.placeholder}</span>
              {mode.references.map((kind) => {
                const meta = REFERENCE_META[kind];
                const Icon = meta.icon;
                const active = kind === "project" && menuView === "apps";
                return (
                  <button
                    key={kind}
                    ref={kind === "project" ? projectChipRef : undefined}
                    type="button"
                    onClick={() => onReference(kind)}
                    className={clsx(
                      "pointer-events-auto relative inline-flex h-[26px] items-center gap-1 rounded-[12px] px-[9px] py-px text-[14px] leading-6 text-[#6f7173] transition-colors duration-150 hover:bg-black/[0.04] hover:text-[#3b3b3b]",
                      active && "bg-black/[0.06] text-[#3b3b3b]",
                    )}
                  >
                    <DashedOutline />
                    <Icon className="relative shrink-0" />
                    <span className="relative -top-px">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-[6px] px-4 pb-1">
            {attachments.map((a) => {
              const Icon = REFERENCE_META[a.kind].icon;
              return (
                <span
                  key={a.id}
                  className="flex h-[28px] max-w-[260px] items-center gap-[6px] rounded-[8px] bg-[#f2f2f2] pl-[8px] pr-[4px] text-[13px] text-[#333]"
                >
                  <Icon className="shrink-0 text-[#666]" />
                  <span className="truncate">{a.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${a.name}`}
                    onClick={() => setAttachments((l) => l.filter((x) => x.id !== a.id))}
                    className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[#777] hover:bg-[#e2e2e2] hover:text-[#222]"
                  >
                    <X className="h-3 w-3" strokeWidth={2.25} />
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {/* bottom toolbar */}
        <div className="flex h-[56px] w-full items-center justify-between bg-transparent p-3">
          <div className="flex min-w-0 flex-row items-center gap-[2px]">
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-label="Add a file or project"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => {
                  setSettingsOpen(false);
                  setMenuView((v) => (v ? null : "main"));
                }}
                className={clsx(
                  "grid h-8 w-8 place-items-center rounded-[30px] text-[#6f7173] transition-colors duration-200",
                  menuOpen ? "bg-[#f0f0f0]" : "hover:bg-[#f0f0f0]",
                )}
              >
                <PlusIcon className={clsx("transition-transform duration-200", menuOpen && "rotate-45")} />
              </button>
              {menuView && (
                <AnchoredPortal
                  anchor={menuRef}
                  contentRef={menuLayerRef}
                  placement={menuAbove ? "above" : "below"}
                  gap={menuAbove ? 23 : 8}
                  dx={-8}
                >
                  <AddMenu
                    view={menuView}
                    onView={setMenuView}
                    agent={agent}
                    onAgent={setAgent}
                    onUpload={() => {
                      setMenuView(null);
                      openFilePicker("image/*,video/*,audio/*", "image");
                    }}
                  />
                </AnchoredPortal>
              )}
            </div>

            {mode.hasSettings && (
              <div ref={settingsRef} className="relative flex items-center gap-[6px]">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={settingsOpen}
                  data-state={settingsOpen ? "open" : "closed"}
                  onClick={() => {
                    setMenuView(null);
                    setSettingsOpen((o) => !o);
                  }}
                  className="group flex h-8 items-center gap-1 rounded-full border border-transparent bg-transparent px-2 text-[14px] font-medium text-[#3b3b3b] transition-colors duration-200 hover:bg-[#ebebeb] data-[state=open]:bg-[#ebebeb]"
                >
                  <AspectIcon className="shrink-0" />
                  <span className="leading-5">{settingsLabel(settings)}</span>
                  <span className="flex text-[#a3a3a3] transition-transform duration-200 group-data-[state=open]:rotate-180">
                    <ChevronSmallDown />
                  </span>
                </button>
                {settingsOpen && (
                  <AnchoredPortal anchor={settingsRef} contentRef={settingsLayerRef} placement="above" gap={8} dx={1}>
                    <SettingsPopover value={settings} onChange={setSettings} />
                  </AnchoredPortal>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-[2px]">
            <button
              type="button"
              aria-label={listening ? "Stop recording" : "Record a voice message"}
              aria-pressed={listening}
              onClick={() => setListening((l) => !l)}
              className={clsx(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-[30px] border border-transparent p-2 transition-colors duration-200",
                listening ? "bg-[#fee2e2] text-[#dc2626]" : "text-[#45494d] hover:bg-black/[0.06]",
              )}
            >
              <MicIcon />
            </button>
            <button
              type="button"
              aria-label="Send"
              disabled={!canSend}
              onClick={submit}
              className={clsx(
                "relative flex h-8 w-12 shrink-0 items-center justify-center rounded-full transition-[color,opacity,background-color] duration-200",
                canSend ? "bg-[#2e3133] text-white hover:bg-[#2e3133]/90" : "cursor-not-allowed bg-[#efefef] text-[#b9b9b7]",
              )}
            >
              <SendArrow size={canSend ? 20 : 16} />
              {canSend && (
                <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_-2px_0_rgba(0,0,0,0.2),inset_0_2px_10px_rgba(255,255,255,0.4)]" />
              )}
            </button>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
    </div>
  );
}
