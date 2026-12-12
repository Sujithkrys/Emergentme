"use client";

import { Image as ImageIcon } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import type { FrameGroup } from "@/lib/types";
import { ApprovedBadge, DownloadAllButton, SectionHeader } from "./shared";

export default function FramesSection({ groups, approved }: { groups: FrameGroup[]; approved: boolean }) {
  return (
    <div className="flex h-full flex-col pt-[24px]">
      <SectionHeader
        className="pl-[24px] pr-[20px]"
        icon={<ImageIcon className="h-[21px] w-[21px]" strokeWidth={1.7} />}
        title="Frames"
        right={
          <>
            {approved && <ApprovedBadge />}
            <DownloadAllButton />
          </>
        }
      />

      <div className="thin-scroll mt-[20px] min-h-0 flex-1 overflow-y-auto pb-[20px] pl-[20px] pr-[12px]">
        <div className="flex flex-col gap-[28px] pr-[18px]">
          {groups.map((g) => (
            <section key={g.title}>
              <h4 className="mb-[9px] text-[17px] text-[#6f747c]">{g.title}</h4>
              <div className="grid grid-cols-3 items-start gap-[17px]">
                {g.frames.map((f, i) => (
                  <MediaPlaceholder
                    key={`${g.title}-${i}`}
                    media={f}
                    labelSize="md"
                    className="cursor-zoom-in rounded-[12px] transition hover:brightness-[1.04]"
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
