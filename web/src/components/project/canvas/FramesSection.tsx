"use client";

import { useMemo, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { FrameGroup } from "@/lib/types";
import { frameMeta } from "./data";
import Lightbox, { type LightboxItem } from "./Lightbox";
import { ApprovedBadge, DownloadAllButton, SectionHeading } from "./shared";

export default function FramesSection({ groups, approved }: { groups: FrameGroup[]; approved: boolean }) {
  const [open, setOpen] = useState<number | null>(null);

  // Flatten all frames so the lightbox can step across groups.
  const { items, grouped } = useMemo(() => {
    const items: (LightboxItem & { description?: string })[] = [];
    const grouped = groups.map((g) => ({
      title: g.title,
      frames: g.frames.map((media, i) => {
        const meta = frameMeta(media, i);
        items.push({ media, name: meta.name, aspect: meta.aspect, description: meta.description });
        return items.length - 1;
      }),
    }));
    return { items, grouped };
  }, [groups]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SectionHeading
        icon={<ImageIcon className="h-[17px] w-[17px]" strokeWidth={1.6} />}
        title="Frames"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="h-full p-[16px]">
          <div className="thin-scroll h-full w-full overflow-y-auto">
            <div className="flex flex-col gap-[20px] pr-[6px]">
              {grouped.map((g) => (
                <section key={g.title} aria-label={g.title} className="flex flex-col gap-[4px]">
                  <h3 className="text-[14px] leading-[20px] font-medium text-[#6f7173]">{g.title}</h3>
                  <div className="columns-3 gap-[12px]">
                    {g.frames.map((idx) => {
                      const it = items[idx];
                      return (
                        <article
                          key={idx}
                          onClick={() => setOpen(idx)}
                          className="group mb-[12px] flex w-full cursor-pointer break-inside-avoid flex-col"
                        >
                          <div className="relative w-full overflow-hidden rounded-[12px] border-[0.8px] border-[#ebebeb] bg-white transition-all duration-200 group-hover:shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)]">
                            <MediaPlaceholder media={it.media} labelSize="md" className="w-full">
                              <div style={{ aspectRatio: it.aspect }} />
                            </MediaPlaceholder>
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-full flex-col justify-end gap-[8px] overflow-hidden rounded-[12px] p-[16px] opacity-0 transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100">
                              <span className="absolute inset-0 bg-[#060606] opacity-60" />
                              <span className="relative block h-[24px] overflow-hidden text-[14px] leading-[24px] font-semibold text-white/95">{it.name}</span>
                              {it.description && (
                                <span className="relative line-clamp-2 text-[12px] leading-[20px] font-[480] text-white/40">
                                  {it.description}
                                </span>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>

      {open !== null && <Lightbox items={items} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
