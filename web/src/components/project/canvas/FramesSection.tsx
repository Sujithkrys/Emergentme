"use client";

import { Image as ImageIcon } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { FrameGroup } from "@/lib/types";
import { ApprovedBadge, DownloadAllButton, SectionHeader } from "./shared";

export default function FramesSection({ groups, approved }: { groups: FrameGroup[]; approved: boolean }) {
  return (
    <div className="flex h-full flex-col pt-[19.2px]">
      <SectionHeader
        className="pl-[19.2px] pr-[16px]"
        icon={<ImageIcon className="h-[16.8px] w-[16.8px]" strokeWidth={1.7} />}
        title="Frames"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="thin-scroll mt-[16px] min-h-0 flex-1 overflow-y-auto pb-[16px] pl-[16px] pr-[9.6px]">
        <div className="flex flex-col gap-[22.4px] pr-[14.4px]">
          {groups.map((g) => (
            <section key={g.title}>
              <h4 className="mb-[7.2px] text-[13.6px] text-[#6f747c]">{g.title}</h4>
              <div className="grid grid-cols-3 items-start gap-[13.6px]">
                {g.frames.map((f, i) => (
                  <MediaPlaceholder
                    key={`${g.title}-${i}`}
                    media={f}
                    labelSize="md"
                    className="cursor-zoom-in rounded-[9.6px] transition hover:brightness-[1.04]"
                  >
                    <div style={{ aspectRatio: f.aspect ?? 3 / 5 }} />
                  </MediaPlaceholder>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
