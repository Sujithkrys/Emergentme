"use client";

import { useState } from "react";
import clsx from "clsx";
import { AGENTS, type AgentId } from "./data";
import {
  ArrowLeftSmall,
  BoltIcon,
  ChevronLeftSmall,
  ChevronRightSmall,
  ChevronSmallDown,
  ClipIcon,
  MonitorIcon,
  SearchIcon,
  ThinCheck,
} from "./icons";

export type AddMenuView = "main" | "apps" | "agent";

interface Props {
  view: AddMenuView;
  onView: (view: AddMenuView) => void;
  agent: AgentId;
  onAgent: (agent: AgentId) => void;
  onUpload: () => void;
}

const MENU =
  "w-[302px] rounded-[16px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_4px_8px_rgba(0,0,0,0.1)]";
const ITEM =
  "flex w-full items-center gap-2 rounded-[8px] text-left outline-none transition-colors duration-150 focus-visible:bg-[#f3f4f5]";
const ITEM_TEXT = "text-[14px] font-medium leading-5 text-[#2e3133]";

/** The "+" menu: attach an app/website, upload a file, or pick the agent. */
export default function AddMenu({ view, onView, agent, onAgent, onUpload }: Props) {
  const [query, setQuery] = useState("");
  // Like a native menu, the first row starts highlighted and the highlight follows the pointer.
  const [hi, setHi] = useState(0);
  const agentName = AGENTS.find((a) => a.id === agent)?.name ?? "";

  if (view === "apps") {
    return (
      <div role="menu" aria-label="Add a file or project" className={clsx(MENU, "flex h-[408px] flex-col")}>
        <label className="flex h-[44px] shrink-0 cursor-text items-center gap-[10px] px-3 text-[#6f7173]">
          <SearchIcon className="shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps and websites"
            aria-label="Search apps and websites"
            className="h-5 min-w-0 flex-1 bg-transparent text-[14px] leading-5 text-[#2e3133] outline-none placeholder:text-[#8a8d90]"
          />
        </label>
        <div className="flex h-[34px] shrink-0 items-center justify-between gap-[6px] px-[6px]">
          <button
            type="button"
            onClick={() => onView("main")}
            className="inline-flex h-8 items-center gap-1 rounded-[8px] px-2 py-1 text-[12px] font-medium leading-5 text-[#212121] transition-colors hover:bg-black/[0.04] active:translate-y-px"
          >
            <ChevronLeftSmall />
            Back
          </button>
          <button
            type="button"
            aria-label="Filter apps by status: All"
            className="inline-flex h-8 items-center gap-1 rounded-[8px] bg-black/[0.06] px-2 py-1 text-[12px] font-medium leading-5 text-black/85 transition-[filter] hover:brightness-95 active:translate-y-px"
          >
            All
            <ChevronSmallDown size={12} className="text-[#6f7173]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pt-[2px]">
          <p className="px-3 pb-4 pt-[14px] text-[13px] font-medium leading-[18px] text-[#8a8d90]">
            {query ? "No apps or websites match your search." : "Your apps and websites will appear here."}
          </p>
        </div>
      </div>
    );
  }

  if (view === "agent") {
    return (
      <div role="menu" aria-label="Select agent" className={MENU}>
        <div className="flex h-[34px] items-center gap-[6px] px-[6px]">
          <button
            type="button"
            onClick={() => onView("main")}
            className="flex h-8 w-full items-center gap-2 rounded-[8px] px-2 py-[6px] text-left text-[14px] leading-5 text-[#3b3b3b] transition-colors hover:bg-[#f3f4f5]"
          >
            <ArrowLeftSmall className="shrink-0" />
            Select Agent
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {AGENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="menuitemradio"
              aria-checked={a.id === agent}
              aria-label={a.name}
              onClick={() => {
                onAgent(a.id);
                onView("main");
              }}
              className={clsx(ITEM, "p-2 hover:bg-[#f3f4f5]")}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <span className={ITEM_TEXT}>{a.name}</span>
                <span className="text-[12px] leading-4 text-[#8a9199]">{a.description}</span>
              </span>
              {a.id === agent && <ThinCheck className="shrink-0 text-[#3b3b3b]" />}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div role="menu" aria-label="Add a file or project" className={MENU}>
      <div className="flex flex-col">
        <button
          type="button"
          role="menuitem"
          onMouseEnter={() => setHi(0)}
          onClick={() => onView("apps")}
          className={clsx(ITEM, "h-9 px-2", hi === 0 && "bg-[#f3f4f5]")}
        >
          <MonitorIcon className="shrink-0 text-[#6f7173]" />
          <span className={clsx(ITEM_TEXT, "flex-1")}>App/website</span>
          <ChevronRightSmall className="shrink-0 text-[#b0b3b6]" />
        </button>
        <button
          type="button"
          role="menuitem"
          onMouseEnter={() => setHi(1)}
          onClick={onUpload}
          className={clsx(ITEM, "h-9 px-2", hi === 1 && "bg-[#f3f4f5]")}
        >
          <span className="flex w-[14px] shrink-0 justify-center text-[#6f7173]">
            <ClipIcon />
          </span>
          <span className={clsx(ITEM_TEXT, "flex-1")}>Upload file</span>
        </button>
        <button
          type="button"
          role="menuitem"
          onMouseEnter={() => setHi(2)}
          onClick={() => onView("agent")}
          className={clsx(ITEM, "h-9 px-2", hi === 2 && "bg-[#f3f4f5]")}
        >
          <BoltIcon className="shrink-0 text-[#6f7173]" />
          <span className={clsx(ITEM_TEXT, "flex-1")}>Agent</span>
          <span className="flex items-center gap-2">
            <span className="truncate text-[13px] font-medium leading-5 text-[#8a9199]">{agentName}</span>
            <ChevronRightSmall className="shrink-0 text-[#b0b3b6]" />
          </span>
        </button>
      </div>
    </div>
  );
}
