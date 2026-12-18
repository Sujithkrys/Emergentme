"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { DotsIcon, EditIcon, PlayIcon, TrashIcon } from "./icons";
import { updatedLabel, type MyVideoItem } from "./data";

interface Props {
  videos: MyVideoItem[];
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  /** Play / open a video (backend videos open their project) */
  onOpen?: (video: MyVideoItem) => void;
}

/** "My videos" tab: centred 768px list of rows with a ⋯ menu (Rename / Delete). */
export default function MyVideos({ videos, onRename, onDelete, onOpen }: Props) {
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center px-[24px] pb-[143px] pt-[80px] text-center">
        <h3 className="text-[18px] font-semibold leading-[24px] tracking-[-0.3px] text-[#1c1c1c]">
          No videos yet
        </h3>
        <p className="mt-[6px] max-w-[358px] text-[14px] leading-[20px] text-[#6f7173]">
          Pick a template or describe your idea and your videos will show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="px-3 pb-[143px] pt-[24px] sm:px-[24px]">
      <div className="mx-auto flex w-full max-w-[768px] flex-col gap-[8px]">
        {videos.map((v) => (
          <VideoRow
            key={v.id}
            video={v}
            menuOpen={menuFor === v.id}
            editing={editing === v.id}
            onOpen={() => onOpen?.(v)}
            onToggleMenu={() => setMenuFor((cur) => (cur === v.id ? null : v.id))}
            onCloseMenu={() => setMenuFor(null)}
            onStartRename={() => {
              setMenuFor(null);
              setEditing(v.id);
            }}
            onFinishRename={(title) => {
              setEditing(null);
              if (title !== null) onRename(v.id, title);
            }}
            onDelete={() => {
              setMenuFor(null);
              onDelete(v.id);
            }}
          />
        ))}
      </div>
    </div>
  );
}

interface RowProps {
  video: MyVideoItem;
  menuOpen: boolean;
  editing: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onStartRename: () => void;
  /** null = cancelled */
  onFinishRename: (title: string | null) => void;
  onDelete: () => void;
  onOpen: () => void;
}

function VideoRow({
  video,
  onOpen,
  menuOpen,
  editing,
  onToggleMenu,
  onCloseMenu,
  onStartRename,
  onFinishRename,
  onDelete,
}: RowProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);

  // Close the menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || moreRef.current?.contains(t)) return;
      onCloseMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMenu();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, onCloseMenu]);

  return (
    <article
      className={clsx(
        "group relative flex items-center gap-2 rounded-[20px] p-[8px] transition sm:gap-[16px]-[background-color,box-shadow] duration-200 hover:bg-white hover:shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        menuOpen && "bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-[16px]">
        <button
          type="button"
          aria-label={`Play ${video.title}`}
          onClick={onOpen}
          className="relative h-[72px] w-[116px] shrink-0 overflow-hidden rounded-[12px] bg-black sm:h-[112px] sm:w-[180px] sm:rounded-[16px]"
        >
          <span className="absolute inset-0 transition-transform duration-300 ease-out group-hover:scale-[1.03]">
            <MediaPlaceholder media={video.media} className="h-full w-full" />
          </span>
          <span
            className={clsx(
              "absolute left-1/2 top-1/2 grid h-[36px] w-[36px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white backdrop-blur-[8px] transition-[transform,background-color] duration-300 group-hover:scale-[1.08] group-hover:bg-[rgba(20,20,20,0.7)]",
              menuOpen ? "scale-[1.08] bg-[rgba(20,20,20,0.7)]" : "bg-[rgba(40,40,40,0.55)]",
            )}
          >
            <PlayIcon size={14} />
          </span>
        </button>

        <span className="flex min-w-0 max-w-[500px] flex-1 flex-col gap-[4px] text-left">
          {editing ? (
            <RenameInput initial={video.title} onDone={onFinishRename} />
          ) : (
            <b className="truncate text-[16px] font-medium leading-[24px] tracking-[-0.16px] text-[#1c1c1c]">
              {video.title}
            </b>
          )}
          <i className="truncate text-[14px] not-italic leading-[20px] text-[#6f7173]">
            {updatedLabel(video.updatedDays)}
          </i>
        </span>
      </div>

      <div className="relative mr-[8px] shrink-0">
        <button
          ref={moreRef}
          type="button"
          aria-label={`Options for ${video.title}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={onToggleMenu}
          className={clsx(
            "grid h-[32px] w-[32px] place-items-center rounded-[10px] text-[#6f7173] transition-colors hover:bg-black/[0.06]",
            menuOpen && "bg-black/[0.06]",
          )}
        >
          <DotsIcon size={16} />
        </button>

        {menuOpen && (
          <div
            ref={menuRef}
            role="menu"
            className="absolute right-[-8px] top-[38px] z-50 flex w-[200px] flex-col rounded-[12px] bg-white p-[6px] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_32px_-12px_rgba(0,0,0,0.06),0_8px_16px_-8px_rgba(0,0,0,0.08)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={onStartRename}
              className="flex h-[36px] w-[188px] items-center gap-[12px] rounded-[8px] px-[6px] py-[8px] text-left text-[#1c1c1c] transition-colors hover:bg-black/[0.04]"
            >
              <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center">
                <EditIcon size={20} />
              </span>
              <span className="flex-1 whitespace-nowrap text-[16px] font-medium leading-[24px]">Rename</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onDelete}
              className="flex h-[36px] w-[188px] items-center gap-[12px] rounded-[8px] px-[6px] py-[8px] text-left text-[#1c1c1c] transition-colors hover:bg-[#fdecec] hover:text-[#d92d20]"
            >
              <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center">
                <TrashIcon size={20} />
              </span>
              <span className="flex-1 whitespace-nowrap text-[16px] font-medium leading-[24px]">Delete</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function RenameInput({ initial, onDone }: { initial: string; onDone: (title: string | null) => void }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const finish = (title: string | null) => {
    if (done.current) return;
    done.current = true;
    const trimmed = title?.trim();
    onDone(trimmed ? trimmed : null);
  };

  return (
    <input
      ref={ref}
      value={value}
      aria-label="Video title"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(value);
        if (e.key === "Escape") finish(null);
      }}
      className="-mx-[6px] h-[24px] rounded-[6px] bg-white px-[6px] text-[16px] font-medium leading-[24px] tracking-[-0.16px] text-[#1c1c1c] outline-none ring-1 ring-[#006be8]/60"
    />
  );
}
