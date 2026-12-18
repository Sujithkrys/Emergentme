"use client";

import { useMemo } from "react";
import TemplateTile from "./TemplateTile";
import { useIsMobile } from "@/lib/use-media";
import type { GalleryTile } from "./data";
import type { Template } from "@/lib/types";

interface Props {
  rows: GalleryTile[][];
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  onUse: (template: Template) => void;
}

/** Left-aligned wrapping cards of one fixed height (used by the saved view). */
export function TemplateWrap({
  tiles,
  height,
  savedIds,
  onToggleSave,
  onUse,
}: {
  tiles: GalleryTile[];
  height: number;
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  onUse: (template: Template) => void;
}) {
  return (
    <div className="flex flex-wrap gap-[8px] px-[8px]">
      {tiles.map(({ template, shape }) => (
        <TemplateTile
          key={template.id}
          template={template}
          shape={shape}
          fixedHeight={height}
          saved={savedIds.has(template.id)}
          onToggleSave={onToggleSave}
          onUse={onUse}
        />
      ))}
    </div>
  );
}

/** Cards per row on phones, where four in a row are too small to read. */
const MOBILE_ROW = 2;

/**
 * Justified rows of four cards (two on phones): each card's flex-grow equals its aspect ratio,
 * so the row fills the width exactly and all cards share one height.
 */
export default function TemplateGrid({ rows, savedIds, onToggleSave, onUse }: Props) {
  const mobile = useIsMobile();
  const shown = useMemo(() => {
    if (!mobile) return rows;
    const tiles = rows.flat();
    return Array.from({ length: Math.ceil(tiles.length / MOBILE_ROW) }, (_, i) =>
      tiles.slice(i * MOBILE_ROW, (i + 1) * MOBILE_ROW),
    );
  }, [rows, mobile]);

  return (
    <div className="flex flex-col gap-[8px] px-[8px]">
      {shown.map((row, r) => (
        <div key={r} className="flex gap-[8px]">
          {row.map(({ template, shape }) => (
            <TemplateTile
              key={template.id}
              template={template}
              shape={shape}
              saved={savedIds.has(template.id)}
              onToggleSave={onToggleSave}
              onUse={onUse}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
