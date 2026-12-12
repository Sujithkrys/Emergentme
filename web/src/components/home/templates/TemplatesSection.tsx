"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Bookmark } from "lucide-react";
import CategoryBar from "./CategoryBar";
import TemplateGrid from "./TemplateGrid";
import MyVideos from "./MyVideos";
import { MY_VIDEOS_COUNT, TEMPLATE_CATEGORIES, TEMPLATES } from "@/lib/mock-data";
import type { Template, TemplateCategory } from "@/lib/types";

export interface TemplatesSectionProps {
  onUseTemplate: (template: Template) => void;
  /** The scrolling element of the Home page, for sticky / scroll-spy behaviour */
  scrollRoot: React.RefObject<HTMLDivElement | null>;
}

type TopTab = "templates" | "videos";

/** Where the sticky category bar rests, measured from the top of the scroller. */
const STICKY_TOP = 50;
/** A section becomes "current" once its heading passes this line (below the bar). */
const SPY_LINE = 240;
/** Where a section heading lands after clicking its pill (just under the bar). */
const SCROLL_TARGET = 142;

const TEMPLATES_BY_CATEGORY = TEMPLATE_CATEGORIES.map((c) => ({
  ...c,
  templates: TEMPLATES.filter((t) => t.category === c.id),
})).filter((c) => c.templates.length > 0);

export default function TemplatesSection({ onUseTemplate, scrollRoot }: TemplatesSectionProps) {
  const [tab, setTab] = useState<TopTab>("templates");
  const [activeId, setActiveId] = useState<TemplateCategory>(TEMPLATES_BY_CATEGORY[0].id);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());

  const sectionRefs = useRef<Partial<Record<TemplateCategory, HTMLElement | null>>>({});
  const headerRef = useRef<HTMLDivElement>(null);
  /** While a click-triggered smooth scroll runs, scroll-spy must not fight it. */
  const lockRef = useRef<number>(0);
  /** Category to scroll to once the category sections have rendered again. */
  const pendingRef = useRef<TemplateCategory | null>(null);

  const showSections = tab === "templates" && !savedOnly;

  const scrollToCategory = (id: TemplateCategory) => {
    const root = scrollRoot.current;
    const el = headingOf(sectionRefs.current[id]);
    if (!root || !el) return;
    lockRef.current = Date.now() + 1000;
    smoothScroll(root, offsetIn(root, el) - SCROLL_TARGET);
  };

  /** Keep the tabs in view when switching views from deep in the gallery. */
  const revealHeader = () => {
    const root = scrollRoot.current;
    const header = headerRef.current;
    if (!root || !header) return;
    const y = offsetIn(root, header);
    if (root.scrollTop > y) smoothScroll(root, y - 24);
  };

  // Scroll-spy: highlight the section whose top has passed the spy line.
  useEffect(() => {
    const root = scrollRoot.current;
    if (!root || !showSections) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      if (Date.now() < lockRef.current) return;
      const rootTop = root.getBoundingClientRect().top;
      let current = TEMPLATES_BY_CATEGORY[0].id;
      for (const c of TEMPLATES_BY_CATEGORY) {
        const el = headingOf(sectionRefs.current[c.id]);
        if (el && el.getBoundingClientRect().top - rootTop <= SPY_LINE) current = c.id;
      }
      // The last sections can't reach the spy line; treat the bottom as the last one.
      const atBottom = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
      const last = TEMPLATES_BY_CATEGORY[TEMPLATES_BY_CATEGORY.length - 1];
      const lastEl = sectionRefs.current[last.id];
      if (atBottom && lastEl && lastEl.getBoundingClientRect().top < root.getBoundingClientRect().bottom) {
        current = last.id;
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onScrollEnd = () => {
      lockRef.current = 0;
    };

    root.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("scrollend", onScrollEnd);
    return () => {
      root.removeEventListener("scroll", onScroll);
      root.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(frame);
    };
  }, [scrollRoot, showSections]);

  // After leaving the saved view, scroll to the category that was clicked.
  useEffect(() => {
    if (!showSections || !pendingRef.current) return;
    const id = pendingRef.current;
    pendingRef.current = null;
    const raf = requestAnimationFrame(() => {
      const root = scrollRoot.current;
      const el = headingOf(sectionRefs.current[id]);
      if (!root || !el) return;
      lockRef.current = Date.now() + 1000;
      smoothScroll(root, offsetIn(root, el) - SCROLL_TARGET);
    });
    return () => cancelAnimationFrame(raf);
  }, [showSections, scrollRoot]);

  const handleSelect = (id: TemplateCategory) => {
    setActiveId(id);
    if (savedOnly) {
      pendingRef.current = id;
      setSavedOnly(false);
      return;
    }
    scrollToCategory(id);
  };

  const handleToggleSaved = () => {
    setSavedOnly((v) => !v);
    revealHeader();
  };

  const handleTab = (next: TopTab) => {
    setTab(next);
    revealHeader();
  };

  const toggleSave = useCallback((id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const savedTemplates = useMemo(() => TEMPLATES.filter((t) => savedIds.has(t.id)), [savedIds]);

  return (
    <section aria-label="Templates" className="pt-[60px]">
      {/* Top-level underline tabs */}
      <div ref={headerRef} className="flex items-end justify-center gap-[30px]" role="tablist">
        <TopTabButton active={tab === "templates"} onClick={() => handleTab("templates")}>
          Templates
        </TopTabButton>
        <TopTabButton active={tab === "videos"} onClick={() => handleTab("videos")}>
          My videos
          <span
            className={clsx(
              "ml-[10px] inline-flex h-[22px] min-w-[26px] items-center justify-center rounded-full px-2 text-[14px] font-medium tabular-nums",
              tab === "videos" ? "bg-zinc-900 text-white" : "bg-[#e3e6f0] text-zinc-500",
            )}
          >
            {MY_VIDEOS_COUNT}
          </span>
        </TopTabButton>
      </div>

      {tab === "videos" ? (
        <MyVideos />
      ) : (
        <div className="relative mt-[26px]">
          {/* Sticky floating category bar */}
          <div
            className="pointer-events-none sticky z-30 flex justify-center px-4"
            style={{ top: STICKY_TOP }}
          >
            <CategoryBar
              categories={TEMPLATES_BY_CATEGORY}
              activeId={activeId}
              savedActive={savedOnly}
              savedCount={savedIds.size}
              onSelect={handleSelect}
              onToggleSaved={handleToggleSaved}
            />
          </div>

          {savedOnly ? (
            <div className="pt-[50px]">
              <SectionHeader
                heading="Saved"
                subheading="Templates you bookmarked to come back to later"
              />
              {savedTemplates.length > 0 ? (
                <TemplateGrid
                  templates={savedTemplates}
                  savedIds={savedIds}
                  onToggleSave={toggleSave}
                  onUse={onUseTemplate}
                />
              ) : (
                <div className="mx-[10px] flex flex-col items-center justify-center rounded-[14px] border border-dashed border-zinc-300 bg-white/60 py-20 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
                    <Bookmark size={22} />
                  </span>
                  <p className="mt-4 text-[17px] font-medium text-zinc-900">No saved templates yet</p>
                  <p className="mt-1 text-[15px] text-zinc-500">
                    Hover a template and tap the bookmark to keep it here.
                  </p>
                </div>
              )}
            </div>
          ) : (
            TEMPLATES_BY_CATEGORY.map((c, i) => (
              <div
                key={c.id}
                id={`templates-${c.id}`}
                ref={(el) => {
                  sectionRefs.current[c.id] = el;
                }}
                className={i === 0 ? "pt-[46px]" : "pt-[68px]"}
              >
                <SectionHeader heading={c.heading} subheading={c.subheading} />
                <TemplateGrid
                  templates={c.templates}
                  savedIds={savedIds}
                  onToggleSave={toggleSave}
                  onUse={onUseTemplate}
                />
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}

function offsetIn(root: HTMLElement, el: HTMLElement) {
  return el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
}

function smoothScroll(root: HTMLElement, y: number) {
  root.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
}

/** Sections are measured by their heading so padding changes don't shift the targets. */
function headingOf(section: HTMLElement | null | undefined): HTMLElement | null {
  return (section?.firstElementChild as HTMLElement | null) ?? section ?? null;
}

function TopTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={clsx(
        "relative flex items-center pb-[11px] text-[20px] leading-7 transition-colors",
        active ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800",
      )}
    >
      {children}
      <span
        aria-hidden
        className={clsx(
          "absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-zinc-900 transition-opacity",
          active ? "opacity-100" : "opacity-0",
        )}
      />
    </button>
  );
}

function SectionHeader({ heading, subheading }: { heading: string; subheading: string }) {
  return (
    <header className="px-[30px] pb-8">
      <h2 className="text-[20px] font-medium leading-7 text-zinc-900">{heading}</h2>
      <p className="mt-[7px] text-[17px] leading-6 text-zinc-500">{subheading}</p>
    </header>
  );
}
