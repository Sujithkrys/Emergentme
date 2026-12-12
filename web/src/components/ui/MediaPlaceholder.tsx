import clsx from "clsx";
import type { Media } from "@/lib/types";

interface Props {
  media: Media;
  className?: string;
  /** Size of the overlay label text */
  labelSize?: "sm" | "md" | "lg" | "xl";
  children?: React.ReactNode;
}

const LABEL_SIZE = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-2xl",
  xl: "text-5xl",
};

/**
 * Stand-in for generated images/videos. Renders the media gradient with a soft
 * vignette and optional label. Swap for <img>/<video> once real assets exist.
 */
export default function MediaPlaceholder({ media, className, labelSize = "lg", children }: Props) {
  return (
    <div
      className={clsx("relative overflow-hidden", className)}
      style={{ background: media.gradient }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_20%,rgba(255,255,255,0.18),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
      {media.label && (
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
