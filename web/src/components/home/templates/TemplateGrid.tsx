"use client";

import clsx from "clsx";
import TemplateTile from "./TemplateTile";
import type { Template } from "@/lib/types";

type Layout = "masonry" | "landscape" | "portrait";

/**
 * Picks a layout from the tiles' spans:
 * - mixed spans  → 8-column masonry with fixed 395px rows (narrow = 1 col, wide = 3 cols)
 * - all wide     → 4 equal 16:9 tiles per row
 * - all narrow   → 6 equal portrait tiles per row
 */
function layoutFor(templates: Template[]): Layout {
  const wide = templates.filter((t) => t.span === 3).length;
  if (wide === templates.length) return "landscape";
  if (wide === 0) return "portrait";
  return "masonry";
}

const GRID: Record<Layout, string> = {
  masonry:
    "grid-flow-row-dense grid-cols-4 auto-rows-[260px] lg:grid-cols-8 lg:auto-rows-[395px]",
  landscape: "grid-cols-2 lg:grid-cols-4",
  portrait: "grid-cols-3 auto-rows-[340px] lg:grid-cols-6 lg:auto-rows-[395px]",
};

interface Props {
  templates: Template[];
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  onUse: (template: Template) => void;
}

export default function TemplateGrid({ templates, savedIds, onToggleSave, onUse }: Props) {
  const layout = layoutFor(templates);

  return (
    <div className={clsx("grid gap-[10px] px-[10px]", GRID[layout])}>
      {templates.map((tpl) => {
        const wide = tpl.span === 3;
        return (
          <TemplateTile
            key={tpl.id}
            template={tpl}
            saved={savedIds.has(tpl.id)}
            onToggleSave={onToggleSave}
            onUse={onUse}
            labelSize={layout === "masonry" ? (wide ? "xl" : "md") : layout === "landscape" ? "lg" : "md"}
            className={clsx(
              layout === "masonry" && (wide ? "col-span-2 lg:col-span-3" : "col-span-1"),
              layout === "landscape" && "aspect-video",
            )}
          />
        );
      })}
    </div>
  );
}
