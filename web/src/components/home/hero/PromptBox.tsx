"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  AppWindow,
  ArrowUp,
  ChevronDown,
  Image as ImageIcon,
  Link2,
  Music,
  Plus,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ReferenceKind, VideoSettings } from "@/lib/types";
import { IDEAS_SOURCE } from "@/lib/mock-data";
import type { ModeConfig } from "./modes";
import SettingsPopover, { FORMATS, RESOLUTIONS } from "./SettingsPopover";
import { useDismiss } from "./useDismiss";

const REFERENCE_META: Record<ReferenceKind, { label: string; icon: LucideIcon; accept?: string }> = {
  project: { label: "Project", icon: AppWindow },
  video: { label: "Video", icon: Video, accept: "video/*" },
  image: { label: "Image", icon: ImageIcon, accept: "image/*" },
  audio: { label: "Audio", icon: Music, accept: "audio/*" },
  url: { label: "URL", icon: Link2 },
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

const MAX_TEXTAREA = 260;

/** Square with corner brackets (aspect / resolution). */
function RatioIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden className="text-[#3a3a3a]">
      <rect x="1.75" y="2.25" width="14.5" height="13.5" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.5 5.5H12.75V7.75M7.5 12.5H5.25V10.25" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <rect x="6.25" y="1.5" width="5.5" height="10" rx="2.75" fill="currentColor" />
      <path d="M3.75 8.5C3.75 11.4 6.1 13.5 9 13.5C11.9 13.5 14.25 11.4 14.25 8.5M9 13.5V16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function PromptBox({ mode, onSubmit }: Props) {
  const [text, setText] = useState("");
  const [settings, setSettings] = useState<VideoSettings>({ resolution: "720p", format: "auto" });
  const [settingsTouched, setSettingsTouched] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingKind = useRef<ReferenceKind>("image");
  const settingsRef = useRef<HTMLDivElement>(null);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  useDismiss(settingsRef, settingsOpen, closeSettings);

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

  const onReference = (kind: ReferenceKind) => {
    const meta = REFERENCE_META[kind];
    if (meta.accept) {
      pendingKind.current = kind;
      if (fileRef.current) {
        fileRef.current.accept = meta.accept;
        fileRef.current.click();
      }
      return;
    }
    if (kind === "project") addAttachment("project", IDEAS_SOURCE);
    if (kind === "url") {
      setText((t) => (t ? `${t} https://` : "https://"));
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
      return;
    }
    textareaRef.current?.focus();
  };

  const onPlus = () => {
    pendingKind.current = "image";
    if (fileRef.current) {
      fileRef.current.accept = "image/*,video/*,audio/*";
      fileRef.current.click();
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

  const resLabel = RESOLUTIONS.find((r) => r.id === settings.resolution)?.label ?? "Auto";
  const fmt = FORMATS.find((f) => f.id === settings.format);
  const fmtLabel = fmt?.ratio ?? "Auto";

  return (
    <div className="relative z-[5] flex min-h-[205px] flex-col rounded-[22px] border border-[#3b3b3b] bg-white">
      {/* text area + inline placeholder */}
      <div className="relative flex-1 px-[20px] pt-[23px]">
        {!text && (
          <div className="pointer-events-none absolute inset-x-[20px] top-[20px] flex flex-wrap items-center gap-x-[10px] gap-y-[8px]">
            <span className="text-[18px] leading-[32px] tracking-[-0.01em] text-[#a3a3a3]">
              {mode.placeholder}
            </span>
            {mode.references.map((kind) => {
              const meta = REFERENCE_META[kind];
              const Icon = meta.icon;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onReference(kind)}
                  className="pointer-events-auto flex h-[32px] items-center gap-[6px] rounded-[14px] border border-dashed border-[#cecece] px-[10px] text-[18px] tracking-[-0.01em] text-[#8c8e90] transition-colors hover:border-[#a8a8a8] hover:bg-[#f7f7f7] hover:text-[#4a4a4a]"
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        )}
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
          className="thin-scroll relative block w-full resize-none bg-transparent text-[18px] leading-[26px] tracking-[-0.01em] text-[#1f1f1f] caret-[#1f1f1f] outline-none"
        />
        {attachments.length > 0 && (
          <div className="mt-[10px] flex flex-wrap gap-[8px]">
            {attachments.map((a) => {
              const Icon = REFERENCE_META[a.kind].icon;
              return (
                <span
                  key={a.id}
                  className="group flex h-[30px] max-w-[260px] items-center gap-[6px] rounded-[10px] bg-[#f2f2f2] pl-[9px] pr-[6px] text-[14px] text-[#333]"
                >
                  <Icon className="h-[15px] w-[15px] shrink-0 text-[#666]" strokeWidth={1.75} />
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
      </div>

      {/* bottom toolbar */}
      <div className="flex items-center px-[17px] pb-[19px] pt-[12px] pr-[14px]">
        <button
          type="button"
          aria-label="Add files"
          onClick={onPlus}
          className="flex h-[36px] w-[36px] items-center justify-center rounded-full text-[#3a3a3a] transition-colors hover:bg-[#f2f2f2]"
        >
          <Plus className="h-[21px] w-[21px]" strokeWidth={1.6} />
        </button>

        {mode.hasSettings && (
          <div ref={settingsRef} className="relative ml-[5px]">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen((o) => !o)}
              className={clsx(
                "flex h-[40px] items-center gap-[7px] rounded-full pl-[13px] pr-[12px] text-[18px] font-medium text-[#2a2a2a] transition-colors",
                settingsOpen || settingsTouched ? "bg-[#efefef] hover:bg-[#e8e8e8]" : "hover:bg-[#f2f2f2]",
              )}
            >
              <RatioIcon />
              {settingsTouched ? (
                <span className="flex items-center">
                  {resLabel}
                  <span className="mx-[6px] h-[18px] w-px bg-[#c9c9c9]" />
                  {fmtLabel}
                </span>
              ) : (
                <span>Adaptive</span>
              )}
              <ChevronDown
                className={clsx(
                  "h-[16px] w-[16px] text-[#a3a3a3] transition-transform duration-200",
                  settingsOpen && "rotate-180",
                )}
                strokeWidth={1.75}
              />
            </button>
            {settingsOpen && (
              <div className="absolute bottom-[calc(100%+12px)] left-[-1px] z-40">
                <SettingsPopover
                  value={settings}
                  onChange={(next) => {
                    setSettings(next);
                    setSettingsTouched(true);
                  }}
                />
              </div>
            )}
          </div>
        )}

        <div className="flex-1" />

        <button
          type="button"
          aria-label={listening ? "Stop dictation" : "Dictate"}
          aria-pressed={listening}
          onClick={() => setListening((l) => !l)}
          className={clsx(
            "mr-[7px] flex h-[34px] w-[34px] items-center justify-center rounded-full transition-colors",
            listening ? "bg-[#fee2e2] text-[#dc2626]" : "text-[#3a3a3a] hover:bg-[#f2f2f2]",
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
            "flex h-[40px] w-[61px] items-center justify-center rounded-full transition-colors duration-150",
            canSend
              ? "bg-[#1f1f1f] text-white hover:bg-black"
              : "cursor-default bg-[#efefef] text-[#b9b9b7]",
          )}
        >
          <ArrowUp className="h-[21px] w-[21px]" strokeWidth={2} />
        </button>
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
