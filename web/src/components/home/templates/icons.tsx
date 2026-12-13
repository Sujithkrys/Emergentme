/** Small inline icons used by the Home gallery (simple generic shapes). */

interface IconProps {
  className?: string;
  size?: number;
  filled?: boolean;
}

export function BookmarkIcon({ className, size = 16, filled = false }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 2.75h8a.75.75 0 0 1 .75.75v10.1a.4.4 0 0 1-.64.32L8 10.9l-4.11 3.02a.4.4 0 0 1-.64-.32V3.5A.75.75 0 0 1 4 2.75Z" />
    </svg>
  );
}

export function RemixIcon({ className, size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="m11.5 2.5 2 2-2 2M11.5 9.5l2 2-2 2" />
      <path d="M2.5 11.5h1.4c1 0 1.9-.5 2.4-1.3l2.4-3.9c.5-.8 1.4-1.3 2.4-1.3h2.4" />
      <path d="M2.5 4.5h1.4c1 0 1.9.5 2.4 1.3M9.2 9.9l.1.2c.5.8 1.4 1.4 2.4 1.4h1.8" />
    </svg>
  );
}

export function PlayIcon({ className, size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" className={className}>
      <path d="M4 2.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L4.9 2.1a.6.6 0 0 0-.9.5Z" fill="currentColor" />
    </svg>
  );
}

export function DotsIcon({ className, size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <circle cx="3.5" cy="8" r="1.3" fill="currentColor" />
      <circle cx="8" cy="8" r="1.3" fill="currentColor" />
      <circle cx="12.5" cy="8" r="1.3" fill="currentColor" />
    </svg>
  );
}

export function CursorIcon({ className, size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" className={className}>
      <path
        d="M3 2.2v12.2l3.2-3 2.1 4.6 2.2-1-2.1-4.5h4.4Z"
        fill="#1c1c1c"
        stroke="#fff"
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlusIcon({ className, size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M10 4.17v11.66M4.17 10h11.66" stroke="currentColor" strokeWidth={1.67} strokeLinecap="round" />
    </svg>
  );
}

export function MicIcon({ className, size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <rect x="5.3" y="1.2" width="5.1" height="8.9" rx="2.55" stroke="currentColor" strokeWidth={1.45} />
      <path
        d="M2.7 6.6v1.4a5.1 5.1 0 0 0 10.2 0V6.6M7.8 13.1v2.2"
        stroke="currentColor"
        strokeWidth={1.45}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SendArrowIcon({ className, size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7.37 2.43a.9.9 0 0 1 1.27 0l4.03 4.04a.9.9 0 0 1-1.27 1.27L8.9 5.23v7.71a.9.9 0 0 1-1.8 0V5.23L4.6 7.74a.9.9 0 0 1-1.27-1.27Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function EditIcon({ className, size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M2.4 13.6V9.77l6.88-6.84a1.9 1.9 0 0 1 2.64.03l1.15 1.15a1.9 1.9 0 0 1 0 2.64L6.23 13.6H2.4Zm1.87-1.87h1.18l3.76-3.8-1.15-1.15-3.8 3.77v1.18Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function TrashIcon({ className, size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4.08 6.17h11.84M7.2 6.17l.36-1.42a1.5 1.5 0 0 1 1.45-1.13h2.15a1.5 1.5 0 0 1 1.45 1.13l.36 1.42M5.3 6.17l.67 9.06a1.6 1.6 0 0 0 1.6 1.48h4.86a1.6 1.6 0 0 0 1.6-1.48l.67-9.06M8.6 9.2v4.4M11.4 9.2v4.4"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
