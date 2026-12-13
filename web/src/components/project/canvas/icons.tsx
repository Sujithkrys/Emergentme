import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { strokeWidth?: number };

function Svg({ strokeWidth = 1.7, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Document with text lines and a small badge at the lower right. */
export function ScriptIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12.5 21H7a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 7 3h8a2.5 2.5 0 0 1 2.5 2.5V12" />
      <path d="M8 7.5h6" />
      <path d="M8 11h6" />
      <path d="M8 14.5h3" />
      <rect x="15" y="14.5" width="5" height="7" rx="2.5" />
      <path d="M17.5 17.2v1.6" />
    </Svg>
  );
}

/** Full diamond on the left with a partial chevron behind it on the right. */
export function ScenesIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <g transform="matrix(-1 0 0 1 24 0)">
        <path d="M9.5 4.5 2.8 11.2a1.1 1.1 0 0 0 0 1.6l6.7 6.7" />
        <path d="M15 4.2a1.1 1.1 0 0 1 1.6 0l6.2 6.2a1.1 1.1 0 0 1 0 1.6l-6.2 6.2a1.1 1.1 0 0 1-1.6 0l-6.2-6.2a1.1 1.1 0 0 1 0-1.6Z" />
      </g>
    </Svg>
  );
}

/** Play square with a stacked frame behind it. */
export function VideoStackIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="7" y="3" width="14" height="14" rx="2.5" />
      <path d="M12.2 7.6v4.8l4-2.4Z" />
      <path d="M3.5 7.5v11A2.5 2.5 0 0 0 6 21h11" />
    </Svg>
  );
}

/** Rounded video frame with a play triangle and a small sparkle (polish / enhance). */
export function PolishIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M13 20H8a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v3" />
      <path d="M10 9.2v5.6l4.6-2.8Z" />
      <path
        d="M19 15.2c.3 1.4 1.4 2.5 2.8 2.8-1.4.3-2.5 1.4-2.8 2.8-.3-1.4-1.4-2.5-2.8-2.8 1.4-.3 2.5-1.4 2.8-2.8Z"
        fill="currentColor"
      />
    </Svg>
  );
}

/** Credit coin: ring with a four-point sparkle in the middle. */
export function CoinIcon({
  filled = false,
  sparkle = "#fff",
  ...props
}: IconProps & { filled?: boolean; sparkle?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden {...props}>
      {filled ? (
        <circle cx="10" cy="10" r="9" fill="currentColor" />
      ) : (
        <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.6" />
      )}
      <path
        d="M10 5.6c.6 1.9 1.9 3.3 4 4.4-2.1 1.1-3.4 2.5-4 4.4-.6-1.9-1.9-3.3-4-4.4 2.1-1.1 3.4-2.5 4-4.4Z"
        fill={filled ? sparkle : "currentColor"}
      />
    </svg>
  );
}

/** Solid green circle with a white check (Approved badge). */
export function ApprovedIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden {...props}>
      <circle cx="10" cy="10" r="8.4" fill="currentColor" />
      <path d="m6.6 10.2 2.3 2.3 4.6-4.8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Small dismiss X used on dark tiles. */
export function ThinX(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  );
}
