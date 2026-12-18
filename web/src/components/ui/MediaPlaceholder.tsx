"use client";

import { useCallback, useState } from "react";
import clsx from "clsx";
import type { Media } from "@/lib/types";

interface Props {
  media: Media;
  className?: string;
  /** Size of the overlay label text */
  labelSize?: "sm" | "md" | "lg" | "xl";
  /**
   * For video media: draw a playable `<video controls>`. Without it a video is drawn as a
   * still (its poster, or its first frame), which suits thumbnails that have their own play button.
   */
  controls?: boolean;
  children?: React.ReactNode;
}

const LABEL_SIZE = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-lg sm:text-2xl",
  xl: "text-3xl sm:text-5xl",
};

/**
 * Generated image or video. Always paints the media gradient with a soft vignette and optional
 * label; when `media.src` is set the real image/video is drawn on top, in the same box with
 * object-fit cover, once it has loaded. While loading, or if it fails, the gradient stays.
 */
export default function MediaPlaceholder({ media, className, labelSize = "lg", controls = false, children }: Props) {
  const kind = media.kind ?? (media.src ? "image" : undefined);
  // A still video (no controls) is shown through its poster when it has one.
  const stillSrc = kind === "video" && !controls ? media.poster : undefined;
  const key = media.src ? `${kind}|${controls ? "c" : "s"}|${stillSrc ?? media.src}` : null;

  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const ready = key !== null && readyKey === key && failedKey !== key;
  const failed = key !== null && failedKey === key;

  const onReady = useCallback(() => setReadyKey(key), [key]);
  const onFail = useCallback(() => setFailedKey(key), [key]);
  // Images that were already cached may finish before React attaches onLoad.
  const imgRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && img.complete && img.naturalWidth > 0) setReadyKey(key);
    },
    [key],
  );

  const fade = clsx(
    "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
    ready ? "opacity-100" : "opacity-0",
  );

  let real: React.ReactNode = null;
  if (media.src && !failed) {
    if (kind === "video" && controls) {
      real = (
        <video
          key={key}
          src={media.src}
          poster={media.poster}
          controls
          playsInline
          preload="metadata"
          onLoadedMetadata={onReady}
          onError={onFail}
          className={fade}
        />
      );
    } else if (kind === "video" && !stillSrc) {
      real = (
        <video
          key={key}
          src={`${media.src}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          tabIndex={-1}
          aria-hidden
          onLoadedData={onReady}
          onError={onFail}
          className={clsx(fade, "pointer-events-none")}
        />
      );
    } else {
      real = (
        // eslint-disable-next-line @next/next/no-img-element -- remote media from the backend's storage
        <img
          key={key}
          ref={imgRef}
          src={stillSrc ?? media.src}
          alt={media.label ?? ""}
          draggable={false}
          decoding="async"
          onLoad={onReady}
          onError={onFail}
          className={clsx(fade, "pointer-events-none select-none")}
        />
      );
    }
  }

  return (
    <div
      className={clsx("relative overflow-hidden", className)}
      style={{ background: media.gradient }}
    >
      {!ready && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_20%,rgba(255,255,255,0.18),transparent_60%)]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
        </>
      )}
      {real}
      {media.label && !ready && (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <span
            className={clsx(
              "text-center font-semibold tracking-tight text-white drop-shadow-[0_1.6px_6.4px_rgba(0,0,0,0.35)]",
              LABEL_SIZE[labelSize],
            )}
          >
            {media.label}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
