"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import CategoryBar from "./CategoryBar";
import TemplateGrid, { TemplateWrap } from "./TemplateGrid";
import MyVideos from "./MyVideos";
import SavedEmpty from "./SavedEmpty";
import { ALL_TILES, GALLERY, MY_VIDEO_ITEMS, myVideoFromSummary, type GalleryTile, type MyVideoItem } from "./data";
import { listProjects } from "@/lib/api";
import { useIsMobile } from "@/lib/use-media";
import type { Template, TemplateCategory } from "@/lib/types";

export interface TemplatesSectionProps {
  onUseTemplate: (template: Template) => void;
  /** The scrolling element of the Home page, for sticky / scroll-spy behaviour */
  scrollRoot: React.RefObject<HTMLDivElement | null>;
  /** Open a backend project from "My videos" */
  onOpenProject?: (id: string) => void;
}

type TopTab = "templates" | "videos";

/** Where the sticky category bar rests, measured from the top of the scroller. */
const STICKY_TOP = 38;
/** A section becomes current once its heading passes this line. */
const SPY_LINE = 200;
/** Where a section heading lands after clicking its pill (36px under the bar). */
const SCROLL_TARGET = STICKY_TOP + 40 + 36;
/** Where the tabs land when a view switch needs to bring them back into view. */
const TABS_TARGET = 18;

/** Card height in the saved view (same as a P-L-L-P gallery row). */
const SAVED_TILE_HEIGHT = 313;
/** The same on phones, where a landscape card must still fit the screen width. */
const SAVED_TILE_HEIGHT_MOBILE = 180;

const CATEGORY_PILLS = GALLERY.map(({ id, label }) => ({ id, label }));

export default function TemplatesSection({ onUseTemplate, scrollRoot, onOpenProject }: TemplatesSectionProps) {
  const [tab, setTab] = useState<TopTab>("templates");
  const [activeId, setActiveId] = useState<TemplateCategory>(GALLERY[0].id);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [videos, setVideos] = useState<MyVideoItem[]>(MY_VIDEO_ITEMS);
  const mobile = useIsMobile();

  // "My videos" lists the backend's projects when it is up; otherwise the demo list stays.
  useEffect(() => {
    let cancelled = false;
    listProjects()
      .then((rows) => {
        if (!cancelled) setVideos(rows.map((r) => myVideoFromSummary(r, Date.now())));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const tabsRef = useRef<HTMLDivElement>(null);
  const headingRefs = useRef<Partial<Record<TemplateCategory, HTMLElement | null>>>({});
  /** While a click-triggered smooth scroll runs, scroll-spy must not fight it. */
  const lockRef = useRef(0);
  /** Category to scroll to once the sections have rendered again. */
  const pendingRef = useRef<TemplateCategory | null>(null);

  const showSections = tab === "templates" && !savedOnly;

  const scrollToHeading = (id: TemplateCategory) => {
    lockRef.current = Date.now() + 1200;
    scrollHeadingIntoPlace(scrollRoot.current, headingRefs.current[id]);
  };

  /** Keep the tabs in view when switching views from deep in the gallery. */
  const revealTabs = () => {
    const root = scrollRoot.current;
    const tabs = tabsRef.current;
    if (!root || !tabs) return;
    const y = offsetIn(root, tabs) - TABS_TARGET;
    if (root.scrollTop > y) root.scrollTo({ top: y, behavior: "smooth" });
  };

  // Scroll-spy: highlight the last section whose heading has passed the spy line.
  useEffect(() => {
    const root = scrollRoot.current;
    if (!root || !showSections) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      if (Date.now() < lockRef.current) return;
      const rootTop = root.getBoundingClientRect().top;
      let current = GALLERY[0].id;
      for (const s of GALLERY) {
        const el = headingRefs.current[s.id];
        if (el && el.getBoundingClientRect().top - rootTop <= SPY_LINE) current = s.id;
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onScrollEnd = () => {
      lockRef.current = 0;
      update();
    };

    update();
    root.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("scrollend", onScrollEnd);
    return () => {
      root.removeEventListener("scroll", onScroll);
      root.removeEventListener("scrollend", onScrollEnd);
      cancelAnimationFrame(frame);
    };
  }, [scrollRoot, showSections]);

  // After leaving the saved view, scroll to the category that was picked.
  useEffect(() => {
    if (!showSections || !pendingRef.current) return;
    const id = pendingRef.current;
    pendingRef.current = null;
    const headings = headingRefs.current;
    const raf = requestAnimationFrame(() => {
      lockRef.current = Date.now() + 1200;
      scrollHeadingIntoPlace(scrollRoot.current, headings[id]);
    });
    return () => cancelAnimationFrame(raf);
  }, [showSections, scrollRoot]);

  const handleSelect = (id: TemplateCategory) => {
    setActiveId(id);
    if (savedOnly) {
      lockRef.current = Date.now() + 1200;
      pendingRef.current = id;
      setSavedOnly(false);
      return;
    }
    scrollToHeading(id);
  };

  const handleToggleSaved = () => {
    setSavedOnly((v) => !v);
    revealTabs();
  };

  const handleTab = (next: TopTab) => {
    setTab(next);
    revealTabs();
  };

  const toggleSave = useCallback((id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const savedTiles = useMemo(() => {
    const seen = new Set<string>();
    const tiles: GalleryTile[] = [];
    for (const t of ALL_TILES) {
      if (savedIds.has(t.template.id) && !seen.has(t.template.id)) {
        seen.add(t.template.id);
        tiles.push(t);
      }
    }
    return tiles;
  }, [savedIds]);

  return (
    <section aria-label="Templates and videos" className="pt-[48px]">
      {/* Top-level underline tabs */}
      <div ref={tabsRef} className="flex justify-center">
        <div role="tablist" className="flex gap-[24px] pb-[8px]">
          <TopTab active={tab === "templates"} onClick={() => handleTab("templates")}>
            Templates
          </TopTab>
          <TopTab active={tab === "videos"} onClick={() => handleTab("videos")}>
            My videos
            <span className="rounded-[10px] bg-black/[0.06] px-[7px] py-px text-[12.06px] font-medium leading-[16px] tabular-nums text-[#6f7173]">
              {videos.length}
            </span>
          </TopTab>
        </div>
      </div>

      {tab === "videos" ? (
        <MyVideos
          videos={videos}
          onOpen={(v) => v.projectId && onOpenProject?.(v.projectId)}
          onRename={(id, title) =>
            setVideos((list) => list.map((v) => (v.id === id ? { ...v, title } : v)))
          }
          onDelete={(id) => setVideos((list) => list.filter((v) => v.id !== id))}
        />
      ) : (
        <div className="relative mt-[12px]">
          {/* Sticky floating category bar */}
          <div
            className="pointer-events-none sticky z-30 flex justify-center px-[12px]"
            style={{ top: STICKY_TOP }}
          >
            <CategoryBar
              categories={CATEGORY_PILLS}
              activeId={activeId}
              savedActive={savedOnly}
              onSelect={handleSelect}
              onToggleSaved={handleToggleSaved}
            />
          </div>

          {savedOnly ? (
            savedTiles.length > 0 ? (
              <div className="pb-[125px] pt-[36px]">
                <SectionHeading
                  heading="Saved"
                  subheading="Templates you bookmarked, ready when you are"
                />
                <TemplateWrap
                  tiles={savedTiles}
                  height={mobile ? SAVED_TILE_HEIGHT_MOBILE : SAVED_TILE_HEIGHT}
                  savedIds={savedIds}
                  onToggleSave={toggleSave}
                  onUse={onUseTemplate}
                />
              </div>
            ) : (
              <div className="pb-[194px] pt-[89px]">
                <SavedEmpty
                  onBrowse={() => {
                    setActiveId(GALLERY[0].id);
                    lockRef.current = Date.now() + 1200;
                    pendingRef.current = GALLERY[0].id;
                    setSavedOnly(false);
                  }}
                />
              </div>
            )
          ) : (
            <div className="pb-[125px]">
              {GALLERY.map((s, i) => (
                <div
                  key={s.id}
                  id={`templates-${s.id}`}
                  className={i === 0 ? "pt-[36px]" : "pt-[54px]"}
                >
                  <SectionHeading
                    ref={(el) => {
                      headingRefs.current[s.id] = el;
                    }}
                    heading={s.heading}
                    subheading={s.subheading}
                  />
                  <TemplateGrid
                    rows={s.rows}
                    savedIds={savedIds}
                    onToggleSave={toggleSave}
                    onUse={onUseTemplate}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function scrollHeadingIntoPlace(root: HTMLElement | null, el: HTMLElement | null | undefined) {
  if (!root || !el) return;
  root.scrollTo({ top: Math.max(0, offsetIn(root, el) - SCROLL_TARGET), behavior: "smooth" });
}

function offsetIn(root: HTMLElement, el: HTMLElement) {
  return el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
}

function TopTab({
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
        "relative flex items-center gap-[7px] pb-[8px] text-[16.07px] font-medium leading-[24px] tracking-[-0.16px] transition-colors duration-200",
        active ? "text-[#1c1c1c]" : "text-[#6f7173] hover:text-[#1c1c1c]",
      )}
    >
      {children}
      <span
        aria-hidden
        className={clsx(
          "absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#1c1c1c] transition-opacity duration-200",
          active ? "opacity-100" : "opacity-0",
        )}
      />
    </button>
  );
}

function SectionHeading({
  ref,
  heading,
  subheading,
}: {
  ref?: React.Ref<HTMLHeadingElement>;
  heading: string;
  subheading: string;
}) {
  return (
    <h3 ref={ref} className="mb-[23px] flex px-[24px]">
      <span className="flex flex-col gap-[4px]">
        <b className="text-[16.07px] font-medium leading-[24px] tracking-[-0.16px] text-[#1c1c1c]">
          {heading}
        </b>
        <small className="text-[14.07px] font-normal leading-[20px] text-[#6f7173]">{subheading}</small>
      </span>
    </h3>
  );
}
