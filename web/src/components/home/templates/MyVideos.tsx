"use client";

import { Film, Play } from "lucide-react";
import MediaPlaceholder from "@/components/ui/MediaPlaceholder";
import { DEMO_PROJECT, MY_VIDEOS_COUNT } from "@/lib/mock-data";
import type { VideoVersion } from "@/lib/types";

interface MyVideo extends VideoVersion {
  project: string;
  updated: string;
}

const UPDATED = ["Today", "Yesterday", "6 Dec", "4 Dec", "1 Dec", "28 Nov"];

/** Mock list: the demo project's renders, padded with its scene drafts up to MY_VIDEOS_COUNT. */
const MY_VIDEOS: MyVideo[] = Array.from({ length: MY_VIDEOS_COUNT }, (_, i) => {
  const real = DEMO_PROJECT.videos[i];
  if (real) return { ...real, project: DEMO_PROJECT.title, updated: UPDATED[i % UPDATED.length] };
  const scene = DEMO_PROJECT.scenes[i % DEMO_PROJECT.scenes.length];
  return {
    id: `draft-${i}`,
    title: `Scene ${scene.index} draft`,
    version: 1,
    resolution: "720p",
    durationLabel: "00:08",
    media: scene.media,
    project: DEMO_PROJECT.title,
    updated: UPDATED[i % UPDATED.length],
  };
});

export default function MyVideos() {
  return (
    <div className="pt-[40px]">
      <header className="px-[24px]">
        <h2 className="text-[16px] font-medium leading-7 text-zinc-900">My videos</h2>
        <p className="mt-[5.6px] text-[13.6px] leading-6 text-zinc-500">
          Everything you have generated, newest first
        </p>
      </header>

      {MY_VIDEOS.length === 0 ? (
        <div className="mx-[8px] mt-8 flex flex-col items-center justify-center rounded-[11.2px] border border-dashed border-zinc-300 bg-white/60 py-20 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
            <Film size={17.6} />
          </span>
          <p className="mt-4 text-[13.6px] font-medium text-zinc-900">No videos yet</p>
          <p className="mt-1 text-[12px] text-zinc-500">
            Pick a template or describe your idea to make your first video.
          </p>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-3 gap-[8px] px-[8px] lg:grid-cols-6">
          {MY_VIDEOS.map((v) => (
            <li key={v.id}>
              <button type="button" className="group block w-full text-left">
                <div className="relative aspect-[9/16] overflow-hidden rounded-[8px] bg-zinc-200">
                  <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-[1.04]">
                    <MediaPlaceholder media={v.media} labelSize="md" className="h-full w-full" />
                  </div>
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md">
                      <Play size={17.6} className="ml-0.5 fill-white" />
                    </span>
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[9.6px] font-medium tabular-nums text-white backdrop-blur">
                    {v.durationLabel}
                  </span>
                  <span className="absolute left-2.5 top-2.5 rounded-md bg-white/85 px-1.5 py-0.5 text-[9.6px] font-medium text-zinc-800">
                    {v.resolution}
                  </span>
                </div>
                <p className="mt-2.5 truncate px-0.5 text-[12px] font-medium text-zinc-900">
                  {v.title}
                </p>
                <p className="truncate px-0.5 text-[10.4px] text-zinc-500">
                  {v.project} · {v.updated}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
