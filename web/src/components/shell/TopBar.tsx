"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { AppTab } from "@/lib/types";
import AccountMenu from "./AccountMenu";
import { ACCOUNT } from "./data";
import {
  AppBuilderIcon,
  AssistantIcon,
  CoinIcon,
  HomeGridIcon,
  PlusIcon13,
  TabCloseIcon,
} from "./icons";

export { CoinIcon };

interface Props {
  tabs: AppTab[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNewTab: () => void;
  onBuyCredits: () => void;
}

/* ------------------------------------------------------------------ */
/* Left segmented toggle: "App builder" / "Assistant"                  */
/* ------------------------------------------------------------------ */

type Mode = "builder" | "assistant";

function ModeToggle() {
  const [mode, setMode] = useState<Mode>("builder");
  const builder = mode === "builder";

  return (
    <div className="relative h-8 w-[186px] rounded-lg border-[0.8px] border-[rgba(0,38,77,0.05)] bg-[rgba(0,38,77,0.2)] shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)] backdrop-blur-[10px]">
      {/* sliding highlight */}
      <div
        className="absolute left-[5px] top-[3px] h-6 w-[128px] transform-gpu rounded-md bg-[#e6f0fa] shadow-[0_0.727px_0.727px_0.727px_rgba(0,0,0,0.1),inset_0_-1.455px_0_0_rgba(0,0,0,0.2),inset_0_2.182px_3.636px_1.455px_rgba(255,255,255,0.4)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{ transform: builder ? "translateX(0px)" : "translateX(46px)" }}
      >
        <div className="relative h-full w-full">
          <span
            className={clsx(
              "absolute inset-0 flex items-center justify-center gap-1.5 px-3 transition-opacity duration-150 ease-out",
              builder ? "opacity-100 delay-[70ms]" : "opacity-0 delay-0",
            )}
          >
            <AppBuilderIcon className="shrink-0 text-[#00264d]" />
            <span className="whitespace-nowrap text-[13px] font-semibold leading-4 tracking-[-0.5px] text-[#00264d]">
              App builder
            </span>
          </span>
          <span
            className={clsx(
              "absolute inset-0 flex items-center justify-center gap-1.5 px-3 transition-opacity duration-150 ease-out",
              builder ? "opacity-0 delay-0" : "opacity-100 delay-[70ms]",
            )}
          >
            <AssistantIcon className="shrink-0" body="#00264d" visor="#e6f0fa" eyes="#00264d" />
            <span className="whitespace-nowrap text-[13px] font-semibold leading-4 tracking-[-0.5px] text-[#00264d]">
              Assistant
            </span>
          </span>
        </div>
      </div>

      {/* icon-only buttons for the inactive side */}
      <button
        type="button"
        aria-label="App builder"
        title="App builder"
        onClick={() => setMode("builder")}
        className={clsx(
          "absolute left-[5px] top-[4px] z-10 flex h-6 w-[42px] items-center justify-center rounded-md transition-opacity duration-150 ease-out",
          builder ? "pointer-events-none opacity-0 delay-0" : "opacity-100 delay-[70ms] hover:bg-white/10",
        )}
      >
        <AppBuilderIcon className="text-white/60" />
      </button>
      <button
        type="button"
        aria-label="Assistant"
        title="Assistant"
        onClick={() => setMode("assistant")}
        className={clsx(
          "absolute left-[135px] top-[4px] z-10 flex h-6 w-[42px] items-center justify-center rounded-md transition-opacity duration-150 ease-out",
          builder ? "opacity-100 delay-[70ms] hover:bg-white/10" : "pointer-events-none opacity-0 delay-0",
        )}
      >
        <AssistantIcon body="rgba(255,255,255,0.92)" visor="#2a2d32" eyes="#ffffff" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Browser-like tabs                                                   */
/* ------------------------------------------------------------------ */

const ACTIVE_PROJECT_BG = "#fafbfc";
const ACTIVE_HOME_BG = "#ffffff";

function Ears({ color }: { color: string }) {
  // Concave "ears" that blend the active tab into the page below (12px radius).
  return (
    <>
      <div
        className="pointer-events-none absolute bottom-0 -left-[12px] z-10 h-[12px] w-[12px]"
        style={{ background: `radial-gradient(circle at 0 0, transparent 11.5px, ${color} 12px)` }}
      />
      <div
        className="pointer-events-none absolute bottom-0 -right-[12px] z-10 h-[12px] w-[12px]"
        style={{ background: `radial-gradient(circle at 100% 0, transparent 11.5px, ${color} 12px)` }}
      />
    </>
  );
}

interface TabProps {
  tab: AppTab;
  active: boolean;
  showDivider: boolean;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
}

function Tab({ tab, active, showDivider, onSelect, onClose }: TabProps) {
  const isHome = tab.kind === "home";
  const activeBg = isHome ? ACTIVE_HOME_BG : ACTIVE_PROJECT_BG;
  const ref = useRef<HTMLDivElement>(null);

  // On narrow screens the strip scrolls; keep the selected tab in view.
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <div ref={ref} className="flex shrink-0 items-center">
      <div className={clsx("group relative", !isHome && "w-[150px] min-w-[104px] shrink sm:w-[208px] sm:min-w-[120px]")}>
        {active && (
          <>
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-lg" style={{ background: activeBg }}>
              {isHome ? <div className="tab-home-glow absolute inset-0 opacity-[0.36]" /> : <div className="tab-edge absolute inset-0 rounded-t-lg" />}
            </div>
            <Ears color={activeBg} />
          </>
        )}
        <div
          role="tab"
          aria-selected={active}
          tabIndex={0}
          onClick={() => onSelect(tab.id)}
          onAuxClick={(e) => {
            if (e.button === 1 && !isHome) onClose(tab.id);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(tab.id);
            }
          }}
          className={clsx(
            "relative z-20 mx-1 mb-1 flex cursor-pointer items-center justify-between px-[10px] pb-[12px] pt-[10px] text-[13px] font-semibold leading-4 outline-none transition-colors duration-200",
            active ? "rounded-t-[10px]" : "rounded-lg hover:bg-[var(--tab-hover-bg)]",
          )}
        >
          {isHome ? (
            <div className={clsx("flex items-center gap-1.5", active ? "text-[#1c1c1c]" : "text-[rgba(46,49,51,0.8)]")}>
              <HomeGridIcon />
              <p className="hidden sm:block">Home</p>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-2 pr-1">
                {active ? (
                  <div className="animate-status-pulse flex h-3 w-3 shrink-0 items-center justify-center rounded-lg bg-[rgba(31,153,31,0.125)]">
                    <div className="h-1.5 w-1.5 rounded bg-[#1f991f]" />
                  </div>
                ) : (
                  <div className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full">
                    <div className="h-2 w-2 rounded-full bg-[rgba(46,49,51,0.8)]" />
                  </div>
                )}
                <div className="min-w-0 flex-1 overflow-hidden">
                  <span
                    title={tab.title}
                    className={clsx("block truncate", active ? "text-[#2e3133]" : "text-[rgba(46,49,51,0.8)]")}
                  >
                    {tab.title}
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Tab"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(tab.id);
                }}
                className={clsx(
                  "shrink-0 rounded-full p-0.5 text-[rgba(46,49,51,0.5)] transition-[opacity,background-color,color] duration-200 hover:bg-black/[0.06] hover:text-[#2e3133]",
                  active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                )}
              >
                <TabCloseIcon />
              </button>
            </>
          )}
        </div>
      </div>
      <div
        className={clsx(
          "h-5 w-px shrink-0 self-center bg-black/10 transition-opacity duration-200",
          showDivider ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

export default function TopBar({ tabs, activeId, onSelect, onClose, onNewTab, onBuyCredits }: Props) {
  const inProject = tabs.find((t) => t.id === activeId)?.kind === "project";
  const [menuOpen, setMenuOpen] = useState(false);
  const avatarRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <>
      <header
        className={clsx(
          "relative z-[60] h-[56px] shrink-0 overflow-hidden",
          inProject ? "[--tab-hover-bg:rgba(255,255,255,0.3)]" : "[--tab-hover-bg:rgba(255,255,255,0.35)]",
        )}
      >
        {inProject ? (
          <div className="absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-[rgba(243,244,245,0.9)]" />
            <div className="bg-sky-chrome absolute inset-0" />
          </div>
        ) : (
          <div className="bg-glass-chrome absolute inset-0 -z-10" />
        )}

        <div className="flex h-[56px] max-h-[56px] items-center justify-between pr-2">
          {/* left: mode toggle + tabs */}
          <div className="mr-2 flex h-full w-full min-w-0 max-w-[calc(100%-84px)] flex-1 items-end overflow-hidden sm:mr-4 sm:max-w-[calc(100%-280px)]">
            <div className="mb-2 hidden shrink-0 items-center gap-1.5 pl-2 md:flex">
              <ModeToggle />
            </div>
            <div className="flex min-w-0 flex-1 shrink-0 overflow-hidden">
              <div className="relative flex w-full items-center">
                <div role="tablist" className="no-scrollbar relative flex flex-1 items-end space-x-0 overflow-x-auto overflow-y-hidden pl-[12px] pr-[6px] pt-[3px]">
                  {tabs.map((tab, i) => {
                    const active = tab.id === activeId;
                    const nextActive = tabs[i + 1]?.id === activeId;
                    return (
                      <Tab
                        key={tab.id}
                        tab={tab}
                        active={active}
                        showDivider={!active && !nextActive}
                        onSelect={onSelect}
                        onClose={onClose}
                      />
                    );
                  })}
                  {inProject && (
                    <div className="mb-1 flex shrink-0 cursor-pointer items-center">
                      <button
                        type="button"
                        aria-label="New tab"
                        title="New tab"
                        onClick={onNewTab}
                        className="ml-1 flex h-9 w-9 items-center justify-center rounded-md text-[rgba(46,49,51,0.8)] transition-colors duration-200 hover:bg-white/30 hover:text-[#2e3133]"
                      >
                        <PlusIcon13 />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* right: credits + avatar */}
          <div className="flex shrink-0 items-center justify-end gap-2 sm:min-w-[180px]">
            <button
              type="button"
              aria-label="Buy Credits"
              onClick={onBuyCredits}
              className="relative flex h-8 min-w-8 items-center justify-center gap-1 overflow-hidden rounded-[30px] bg-[#ffea80] pl-2 pr-2 shadow-[0_0.727px_0.727px_0_rgba(0,0,0,0.1),0_0_20px_0_rgba(255,234,128,0.4),inset_0_-1.455px_0_0_rgba(0,0,0,0.2),inset_0_2.182px_3.636px_0_rgba(255,255,255,0.4)] transition-[filter] hover:brightness-[1.03] active:translate-y-px"
            >
              <span className="shimmer-stripes-delayed pointer-events-none absolute inset-0" />
              <CoinIcon className="relative text-[#4d2e0f]" />
              <span className="relative hidden text-[14px] font-semibold leading-5 tracking-[-0.2px] text-[#4d2e0f] sm:inline">Buy Credits</span>
            </button>
            <div className="flex items-center justify-end gap-4">
              <div className="inline-flex">
                <button
                  ref={avatarRef}
                  type="button"
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="relative inline-flex h-8 min-h-8 w-8 min-w-8 items-center rounded-full bg-white shadow-[0_0.727px_0.727px_0_rgba(0,0,0,0.1),inset_0_-1.455px_0_0_rgba(0,0,0,0.2),inset_0_2px_5px_0_rgba(255,255,255,0.4)] outline-none transition-[filter] hover:brightness-[1.04] focus-visible:ring-2 focus-visible:ring-[#0066cc]/40"
                >
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_30%_25%,#ffd36b_0%,transparent_55%),radial-gradient(circle_at_75%_80%,#3b82f6_0%,transparent_55%),linear-gradient(135deg,#f59e0b_0%,#f97316_45%,#1d4ed8_100%)] text-[13px] font-semibold leading-none text-white">
                    {ACCOUNT.initials}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <AccountMenu open={menuOpen} onClose={closeMenu} onBuyCredits={onBuyCredits} anchorRef={avatarRef} />
    </>
  );
}
