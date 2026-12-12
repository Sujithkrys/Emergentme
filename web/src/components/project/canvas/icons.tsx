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
