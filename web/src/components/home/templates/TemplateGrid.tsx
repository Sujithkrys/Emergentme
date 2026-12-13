"use client";

import TemplateTile from "./TemplateTile";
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

/**
 * Justified rows of four cards: each card's flex-grow equals its aspect ratio,
 * so the row fills the width exactly and all cards share one height.
 */
export default function TemplateGrid({ rows, savedIds, onToggleSave, onUse }: Props) {
  return (
    <div className="flex flex-col gap-[8px] px-[8px]">
      {rows.map((row, r) => (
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
