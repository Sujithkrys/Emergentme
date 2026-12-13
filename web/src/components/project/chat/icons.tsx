import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** Film clapperboard used in the agent header. */
export function ClapperIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path d="M14.5 3.4 14 7.9M9.5 4.4 9 8.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M4.3 9.6 20 6.6a.9.9 0 0 0 .7-1.1l-.2-.9a2.6 2.6 0 0 0-3-2L6.1 4.8a3 3 0 0 0-2.4 3.6l.1.5a.9.9 0 0 0 .5.7Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3.75 11h16.5v7.6a2.9 2.9 0 0 1-2.9 2.9H6.65a2.9 2.9 0 0 1-2.9-2.9V11Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="8.6" y="14.4" width="2" height="3.9" rx="1" fill="currentColor" />
      <rect x="13.4" y="14.4" width="2" height="3.9" rx="1" fill="currentColor" />
    </svg>
  );
}

/** Small filled chevron (16 box) pointing right; rotate for other directions. */
export function ChevronSmall(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden {...props}>
      <path
        d="M9.85 7.58c.21.26.2.65-.05.89l-3.33 3.33a.67.67 0 1 1-.94-.94L8.39 8 5.53 5.14a.67.67 0 1 1 .94-.94L9.8 7.53l.05.05Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Outlined chevron pointing down (used for dropdown buttons). */
export function ChevronDownThin(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path d="M12 6s-2.95 4-4 4-4-4-4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Compass-style tool icon (skills, reads, voices and other generic tools). */
export function ToolCompassIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <circle cx="8" cy="8" r="6.4" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M10.1 5.9 9.1 9.1 5.9 10.1l1-3.2 3.2-1Z"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Two stacked cards: "Updated the canvas". */
export function ToolCanvasIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <rect x="7" y="3" width="14" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M17 17v1.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 18.5v-9A2.5 2.5 0 0 1 5.5 7H7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Document with folded corner: file writes. */
export function ToolFileIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M8.8 1.6H5.2a2.1 2.1 0 0 0-2.1 2.1v8.6a2.1 2.1 0 0 0 2.1 2.1h5.6a2.1 2.1 0 0 0 2.1-2.1V5.7L8.8 1.6Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M8.6 1.8v2.6a1.2 1.2 0 0 0 1.2 1.2h2.9M5.6 8.6h4.8M5.6 11h3.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** Camera with a play mark: generated video segments. */
export function ToolVideoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <rect x="3" y="6" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="m17 10 3.4-2.1a.7.7 0 0 1 1.1.6v6.9a.7.7 0 0 1-1.1.6L17 14z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 10.2v3.6l3-1.8z" fill="currentColor" />
    </svg>
  );
}

/** Terminal prompt in a rounded square: shell commands. */
export function ToolTerminalIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <rect x="1.8" y="1.8" width="12.4" height="12.4" rx="2.6" stroke="currentColor" strokeWidth="1.2" />
      <path d="m5 6 2 2-2 2M8.4 10.4h2.6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Two overlapping rounded squares: copy to clipboard. */
export function CopyIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <rect x="4.4" y="4.4" width="10" height="10" rx="2.4" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M11.4 4.2v-.4a2.2 2.2 0 0 0-2.2-2.2H3.8a2.2 2.2 0 0 0-2.2 2.2v5.4a2.2 2.2 0 0 0 2.2 2.2h.4"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Credit coin: a disc with a four-point spark cut out. */
export function CoinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm.41 4.59c-.27-.65-.49-.87-.81-.09-.69 1.66-1.52 2.45-3.14 3.14-.17.07-.46.2-.46.36 0 .15.29.29.46.36 1.62.68 2.45 1.48 3.14 3.14.32.79.55.54.81-.09.69-1.61 1.47-2.35 3.1-3.05.17-.08.46-.19.49-.35v-.02c-.03-.16-.32-.27-.49-.35-1.63-.7-2.41-1.44-3.1-3.05Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Play mark inside a rounded frame with a small spark: "Polish video". */
export function PolishIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M21 12.5V8a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v8a5 5 0 0 0 5 5h4.5"
        stroke="currentColor"
        strokeWidth="1.875"
        strokeLinecap="round"
      />
      <path
        d="M14.6 12.7c.8-.5 1.2-.8 1.3-1.2a1.4 1.4 0 0 0 0-1c-.1-.4-.5-.6-1.3-1.2-.5-.4-1-.7-1.5-1-.4-.2-.9-.5-1.3-.7-.8-.4-1.2-.6-1.6-.6-.3.1-.6.3-.8.5-.2.3-.3.8-.3 1.8v3.4c0 1 .1 1.5.3 1.8.2.2.5.4.8.5.4 0 .8-.2 1.6-.6.4-.2.9-.5 1.3-.7.5-.3 1-.6 1.5-1Z"
        stroke="currentColor"
        strokeWidth="1.875"
        strokeLinejoin="round"
      />
      <path
        d="M19 15c.3 1.5 1.5 2.7 3 3-1.5.3-2.7 1.5-3 3-.3-1.5-1.5-2.7-3-3 1.5-.3 2.7-1.5 3-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Small square growing to a big one: "Upscale". */
export function UpscaleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden {...props}>
      <path
        d="M3 10V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-3"
        stroke="currentColor"
        strokeWidth="1.875"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="3" y="14" width="7" height="7" rx="1.75" stroke="currentColor" strokeWidth="1.875" strokeLinejoin="round" />
      <path d="m13 11 4-4M13.5 7H17v3.5" stroke="currentColor" strokeWidth="1.875" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Solid play triangle with rounded corners. */
export function PlayIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M12.84 9.01a1.27 1.27 0 0 0 0-2.02 21.4 21.4 0 0 0-6.6-3.61l-.44-.16A1.38 1.38 0 0 0 3.97 4.35a28.3 28.3 0 0 0 0 7.3 1.38 1.38 0 0 0 1.83 1.13l.44-.16a21.4 21.4 0 0 0 6.6-3.61Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Battery outline: credit state in the notice strip. */
export function BatteryIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M1.33 8c0-1.89 0-2.83.59-3.41C2.5 4 3.45 4 5.33 4h3.34c1.88 0 2.83 0 3.41.59.59.58.59 1.52.59 3.41s0 2.83-.59 3.41c-.58.59-1.53.59-3.41.59H5.33c-1.88 0-2.83 0-3.41-.59C1.33 10.83 1.33 9.89 1.33 8Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="m12.67 6.33.68.12c.46.07.68.11.86.22.17.11.3.27.38.45.08.19.08.42.08.88v.01c0 .46 0 .69-.08.88-.08.18-.21.34-.38.45-.18.11-.4.15-.86.22l-.68.12"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Filled microphone. */
export function MicIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 12 16" aria-hidden {...props}>
      <path
        d="M5.9 10.1a2.52 2.52 0 0 0 2.52-2.52V2.53a2.53 2.53 0 0 0-5.05 0v5.05A2.52 2.52 0 0 0 5.9 10.1Zm4.46-2.52c0 2.52-2.14 4.3-4.46 4.3-2.33 0-4.47-1.78-4.47-4.3H0c0 2.87 2.29 5.24 5.05 5.66V16h1.69v-2.76c2.76-.4 5.05-2.78 5.05-5.66h-1.43Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Thin plus. */
export function PlusThin(props: IconProps) {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden {...props}>
      <path d="M6 .67v10.66M.67 6h10.66" stroke="currentColor" strokeWidth="1.33" strokeLinecap="round" />
    </svg>
  );
}

/** Arrow pointing up (send). */
export function SendArrow(props: IconProps) {
  return (
    <svg viewBox="0 0 17.5 17.5" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.12 3.18a.9.9 0 0 1 1.27 0l4.03 4.04a.9.9 0 0 1-1.27 1.27L9.65 5.98v7.71a.9.9 0 0 1-1.8 0V5.98L5.35 8.49a.9.9 0 0 1-1.27-1.27l4.04-4.04Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Thumbs up / down outlines at 16px. */
export function ThumbUpIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M1.33 8.33c0-.73.6-1.33 1.34-1.33 1.1 0 2 .9 2 2v2.67c0 1.1-.9 2-2 2-.74 0-1.34-.6-1.34-1.34v-4Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m10.32 5.2-.18.58c-.15.47-.22.7-.16.89.04.15.14.28.28.36.17.11.42.11.93.11h.27c1.71 0 2.57 0 2.97.5l.12.19c.31.56-.04 1.33-.75 2.85-.65 1.4-.97 2.1-1.58 2.51l-.18.11c-.63.37-1.42.37-2.99.37h-.34c-1.9 0-2.86 0-3.45-.57-.6-.58-.6-1.5-.6-3.35v-.65c0-.97 0-1.46.17-1.9.18-.45.5-.81 1.14-1.54L8.3 3c.26-.3.4-.46.52-.56.38-.3.9-.28 1.25.05.12.1.23.28.44.62.33.51.49.77.55 1.06.05.26.03.53-.06.78-.1.28-.3.52-.68 1Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ThumbDownIcon(props: IconProps) {
  return <ThumbUpIcon {...props} style={{ transform: "scaleY(-1)", ...props.style }} />;
}

/** Bookmark outline. */
export function BookmarkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M3 11.39V7c0-2.36 0-3.54.73-4.27C4.46 2 5.64 2 8 2s3.54 0 4.27.73C13 3.46 13 4.64 13 7v4.39c0 1.5 0 2.25-.48 2.51-.94.52-2.69-1.21-3.53-1.73-.48-.3-.72-.45-.99-.45s-.51.15-.99.45c-.84.52-2.59 2.25-3.53 1.73C3 13.64 3 12.89 3 11.39Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Tray with a down arrow. */
export function DownloadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M2 11.33c0 .62 0 .93.07 1.19a2 2 0 0 0 1.41 1.41c.26.07.57.07 1.19.07h6.66c.62 0 .93 0 1.19-.07a2 2 0 0 0 1.41-1.41c.07-.26.07-.57.07-1.19"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 7.67s-2.21 3-3 3-3-3-3-3M8 10V2"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Box with an up arrow. */
export function ShareIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden {...props}>
      <path
        d="M5.33 4.67s1.47-1.81 2.27-2.51a.62.62 0 0 1 .8 0c.8.7 2.27 2.51 2.27 2.51M8.02 2.67V10"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.33 7.33c-.93 0-1.4 0-1.75.18-.32.16-.57.42-.73.73-.18.36-.18.82-.18 1.76v.67c0 1.57 0 2.35.49 2.84.49.49 1.27.49 2.84.49h4c1.57 0 2.36 0 2.85-.49.48-.49.48-1.27.48-2.84V10c0-.94 0-1.4-.18-1.76a1.66 1.66 0 0 0-.73-.73c-.36-.18-.82-.18-1.75-.18"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
