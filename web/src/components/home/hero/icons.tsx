// Small inline icons used by the Home hero. Simple geometric shapes, drawn here so
// sizes and stroke weights match the design exactly.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...rest }: IconProps, viewBox = "0 0 20 20") {
  return {
    width: size,
    height: size,
    viewBox,
    fill: "none",
    "aria-hidden": true,
    ...rest,
  } as SVGProps<SVGSVGElement>;
}

/* ---------- mode tab icons (20px, 1.7 stroke) ---------- */

export function LayersIcon(p: IconProps) {
  return (
    <svg {...base(p)} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2.9 17.1 6.5 10 10.1 2.9 6.5Z" />
      <path d="m2.9 10 7.1 3.6 7.1-3.6" />
      <path d="m2.9 13.5 7.1 3.6 7.1-3.6" />
    </svg>
  );
}

export function PhoneIcon(p: IconProps) {
  return (
    <svg {...base(p)} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <rect x="5.6" y="2.4" width="8.8" height="15.2" rx="2.2" />
      <path d="M8.9 14.6h2.2" />
    </svg>
  );
}

export function BrowserIcon(p: IconProps) {
  return (
    <svg {...base(p)} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.6" y="3.6" width="14.8" height="12.8" rx="2.2" />
      <path d="M2.6 7.6h14.8" />
      <path d="M5.3 5.6h.01M7.3 5.6h.01M9.3 5.6h.01" strokeWidth={1.9} />
    </svg>
  );
}

/**
 * Video camera: rounded body + lens wedge. The tab-sized (20px) icon centres the glyph in a
 * 20 box; smaller uses (chips, links) draw it larger inside an 18 box, as in the design.
 */
export function CameraIcon({ strokeWidth, size = 20, ...p }: IconProps) {
  const big = size >= 20;
  return (
    <svg
      {...base({ size, ...p }, big ? "-1.04 -4.375 20 20" : "-0.041 -3.334 18 18")}
      stroke="currentColor"
      strokeWidth={strokeWidth ?? (big ? 1.5 : 1.40625)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="0.625" y="0.625" width="11.667" height="10" rx="1.667" />
      <path d="M12.29 4.375 16.67 1.82a.42.42 0 0 1 .62.36v6.83a.42.42 0 0 1-.64.35L12.29 6.46" />
    </svg>
  );
}

export function BulbIcon(p: IconProps) {
  return (
    <svg {...base(p)} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2.4a5.1 5.1 0 0 0-3.1 9.2c.5.4.8.9.8 1.5v.6h4.6v-.6c0-.6.3-1.1.8-1.5A5.1 5.1 0 0 0 10 2.4Z" />
      <path d="M8 16.8h4" />
    </svg>
  );
}

/* ---------- reference chip icons (16px, 1.25 stroke) ---------- */

export function WindowIcon(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <rect x="1.83" y="2.5" width="12.33" height="11" rx="2" stroke="currentColor" strokeWidth="1.25" />
      <path d="M1.83 5.83H14.17" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="4" cy="4.17" r="0.5" fill="currentColor" />
      <circle cx="5.67" cy="4.17" r="0.5" fill="currentColor" />
    </svg>
  );
}

/* ---------- toolbar ---------- */

export function PlusIcon(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Frame with two corner marks: "adaptive" aspect ratio. */
export function AspectIcon(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <rect x="1.75" y="2.25" width="12.5" height="11.5" rx="1.6" stroke="currentColor" strokeWidth="1" />
      <path
        d="M9.75 5H12v2.25M6.25 11H4V8.75"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronSmallDown(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MicIcon(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 20 20")}>
      <rect x="7.1" y="0.5" width="5.7" height="11.4" rx="2.85" fill="currentColor" />
      <path
        d="M4.25 9.4c.3 3.1 2.75 5.4 5.7 5.4s5.4-2.3 5.7-5.4M9.95 14.9v2.65"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Bold upward arrow for the send button. */
export function SendArrow({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base({ size, ...p }, "0 0 16 16")}>
      <path d="M8 13.6V2.9M3.3 7.2 8 2.5l4.7 4.7" stroke="currentColor" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- menus ---------- */

export function ChevronRightSmall(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronLeftSmall(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="M10.25 3.5 5.75 8l4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowLeftSmall(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="M13 8H3.5M7.5 4 3.5 8l4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MonitorIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p }, "0 0 18 18")}>
      <rect x="2" y="3" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.5 15.5h5M9 13v2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function ClipIcon(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 14 16")} width={14}>
      <path
        d="M10.9 5.9v4.2c0 2.3-1.75 4.2-3.9 4.2s-3.9-1.9-3.9-4.2V4.5c0-1.55 1.15-2.8 2.55-2.8S8.2 2.95 8.2 4.5v5.6c0 .75-.55 1.35-1.2 1.35S5.8 10.85 5.8 10.1V5.9"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BoltIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p }, "0 0 18 18")}>
      <path d="M10.2 2.25 4.5 9.9h4.05l-.75 5.85 5.7-7.65H9.45l.75-5.85Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon(p: IconProps) {
  return (
    <svg {...base({ size: 18, ...p }, "0 0 18 18")}>
      <circle cx="7.874" cy="7.874" r="5.175" stroke="currentColor" strokeWidth="1.57" />
      <path d="m11.813 11.813 3.373 3.373" stroke="currentColor" strokeWidth="1.57" strokeLinecap="round" />
    </svg>
  );
}

export function ThinCheck(p: IconProps) {
  return (
    <svg {...base({ size: 16, ...p }, "0 0 16 16")}>
      <path d="m3.2 8.4 2.9 2.9 6.7-6.7" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Solid tick used in the workspace dropdown. */
export function SolidTick(p: IconProps) {
  return (
    <svg {...base({ size: 14, ...p }, "0 0 14 12")} height={12}>
      <path d="M4.6 11.5 0 6.9l2.1-2.1 2.5 2.5L11.9 0 14 2.1Z" fill="currentColor" />
    </svg>
  );
}

/* ---------- format icons (16px box, 20 viewBox) ---------- */

export function FormatGlyph({ format, ...p }: IconProps & { format: "auto" | "9:16" | "3:4" | "1:1" | "16:9" }) {
  const rect = {
    auto: { x: 4, y: 4, w: 12, h: 12 },
    "9:16": { x: 4, y: 1.5, w: 12, h: 17 },
    "3:4": { x: 4, y: 3, w: 12, h: 14 },
    "1:1": { x: 4, y: 4, w: 12, h: 12 },
    "16:9": { x: 1.5, y: 4, w: 17, h: 12 },
  }[format];
  return (
    <svg {...base({ size: 16, ...p }, "0 0 20 20")}>
      <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx="2" stroke="currentColor" />
      {format === "auto" && (
        <>
          <path
            d="M14.17 7.9V6.67a.83.83 0 0 0-.84-.84h-1.66M5.83 12.5v.83c0 .46.37.84.84.84H7.5"
            stroke="currentColor"
            strokeWidth="0.5"
          />
          <path
            d="M10 7.9c.25 1.2.9 1.85 2.1 2.1-1.2.25-1.85.9-2.1 2.1-.25-1.2-.9-1.85-2.1-2.1 1.2-.25 1.85-.9 2.1-2.1Z"
            fill="currentColor"
          />
        </>
      )}
    </svg>
  );
}
