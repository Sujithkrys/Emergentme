"use client";

import { useId } from "react";
import clsx from "clsx";

type IconProps = { className?: string };

const COIN_PATH =
  "M10 2C14.4183 2 18 5.58172 18 10C18 14.4183 14.4183 18 10 18C5.58172 18 2 14.4183 2 10C2 5.58172 5.58172 2 10 2ZM10 6C9.8446 6.00211 9.71316 6.29471 9.6377 6.45996C8.9538 8.08527 8.16008 8.91405 6.49805 9.60645C5.70417 9.9268 5.95345 10.1491 6.58984 10.4082C8.19637 11.1026 8.9416 11.8788 9.6377 13.5166C9.71958 13.6883 9.82911 13.9713 9.99219 14H10.0107C10.1723 13.9709 10.2824 13.6901 10.3643 13.5166H10.3623C11.0584 11.8789 11.8031 11.1026 13.4102 10.4082C14.0634 10.1446 14.2819 9.92302 13.502 9.60645C11.8402 8.91401 11.0482 8.0872 10.3623 6.45996C10.2868 6.29657 10.1555 6.00191 10 6Z";

/** Credit coin: soft halo + coin with a four-point spark cut out. Uses currentColor. */
export function CoinIcon({ className }: IconProps) {
  return (
    <span className={clsx("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full", className)} aria-hidden>
      <svg viewBox="0 0 20 20" fill="none" className="h-full w-full">
        <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.1" />
        <path d={COIN_PATH} fill="currentColor" />
      </svg>
    </span>
  );
}

/** "App builder" glyph: a window with a filled status strip and two dots. */
export function AppBuilderIcon({ className }: IconProps) {
  const id = useId();
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <mask id={id} maskUnits="userSpaceOnUse" x="1" y="3" width="18" height="14" style={{ maskType: "luminance" }}>
        <rect x="2.5" y="4" width="15" height="12" rx="1.125" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M2.5 11.5H17.5V14.875C17.5 15.496 16.996 16 16.375 16H3.625C3.004 16 2.5 15.496 2.5 14.875V11.5Z" fill="white" stroke="white" strokeWidth="1.5" />
        <circle cx="15.25" cy="13.75" r="0.75" fill="black" />
        <circle cx="13" cy="13.75" r="0.75" fill="black" />
      </mask>
      <g mask={`url(#${id})`}>
        <rect x="1" y="1" width="18" height="18" fill="currentColor" />
      </g>
    </svg>
  );
}

/** Assistant glyph: a small speech-bubble bot with a visor. */
export function AssistantIcon({
  className,
  body = "currentColor",
  visor = "#2a2d32",
  eyes = "#ffffff",
}: IconProps & { body?: string; visor?: string; eyes?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 22 22" fill="none" className={className} aria-hidden>
      <path
        d="M5.9 2.75H16.1C17.67 2.75 18.93 4.01 18.93 5.56V13.75C18.93 15.3 17.67 16.56 16.1 16.56H11L7.08 19.5C6.6 19.85 5.88 19.5 5.88 18.87V16.56C4.33 16.56 3.07 15.3 3.07 13.75V5.56C3.07 4.01 4.33 2.75 5.9 2.75Z"
        fill={body}
      />
      <rect x="0" y="6.42" width="1.84" height="6.65" rx="0.92" fill={body} />
      <rect x="20.16" y="6.33" width="1.84" height="6.65" rx="0.92" fill={body} />
      <rect x="4.58" y="5.5" width="12.83" height="6.42" rx="3.21" fill={visor} />
      <rect x="7.33" y="7.33" width="1.83" height="2.75" rx="0.92" fill={eyes} />
      <rect x="12.83" y="7.33" width="1.83" height="2.75" rx="0.92" fill={eyes} />
    </svg>
  );
}

export function HomeGridIcon({ className }: IconProps) {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="currentColor" className={className} aria-hidden>
      <rect x="0" y="0" width="6" height="6" rx="1.6" />
      <rect x="7" y="0" width="6" height="6" rx="1.6" />
      <rect x="0" y="7" width="6" height="6" rx="1.6" />
      <rect x="7" y="7" width="6" height="6" rx="1.6" />
    </svg>
  );
}

export function PlusIcon13({ className }: IconProps) {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className={className} aria-hidden>
      <path
        opacity="0.8"
        d="M6.594 0.255C7.056 0.302 7.417 0.692 7.417 1.167V5.583H11.833C12.339 5.583 12.75 5.994 12.75 6.5L12.745 6.594C12.698 7.056 12.308 7.417 11.833 7.417H7.417V11.833C7.417 12.308 7.056 12.698 6.594 12.745L6.5 12.75C5.994 12.75 5.583 12.339 5.583 11.833V7.417H1.167C0.661 7.417 0.25 7.006 0.25 6.5L0.255 6.406C0.302 5.944 0.692 5.583 1.167 5.583H5.583V1.167C5.583 0.661 5.994 0.25 6.5 0.25L6.594 0.255Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.5"
      />
    </svg>
  );
}

/** Plan badge glyph: one large four-point spark with two small ones. */
export function StarsIcon({ className }: IconProps) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M11.3 5.6L12.4 8.9C12.9 10.4 14.1 11.6 15.6 12.1L18.9 13.2L15.6 14.3C14.1 14.8 12.9 16 12.4 17.5L11.3 20.8L10.2 17.5C9.7 16 8.5 14.8 7 14.3L3.7 13.2L7 12.1C8.5 11.6 9.7 10.4 10.2 8.9L11.3 5.6Z" />
      <path d="M17.1 3.4L17.6 4.9C17.8 5.6 18.4 6.1 19.1 6.4L20.6 6.9L19.1 7.4C18.4 7.6 17.8 8.2 17.6 8.9L17.1 10.4L16.6 8.9C16.4 8.2 15.8 7.6 15.1 7.4L13.6 6.9L15.1 6.4C15.8 6.1 16.4 5.6 16.6 4.9L17.1 3.4Z" />
      <circle cx="5.4" cy="6" r="1.2" />
    </svg>
  );
}

export function TabCloseIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CardIcon({ className }: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M2.5 8.5H17.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5.5 13H8.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function PersonIcon({ className }: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <circle cx="10" cy="6.67" r="4.17" stroke="currentColor" strokeWidth="1.67" />
      <path d="M3.33 17.5C3.33 13.82 6.32 10.83 10 10.83C13.68 10.83 16.67 13.82 16.67 17.5" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" />
    </svg>
  );
}

export function HelpSquareIcon({ className }: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M17 5.625C17 4.175 15.825 3 14.375 3H5.625C4.175 3 3 4.175 3 5.625V14.375C3 15.825 4.175 17 5.625 17H14.375C15.825 17 17 15.825 17 14.375V5.625ZM10 8.323C10.604 8.323 11.094 7.833 11.094 7.229C11.094 6.625 10.604 6.135 10 6.135C9.396 6.135 8.906 6.625 8.906 7.229C8.906 7.833 9.396 8.323 10 8.323ZM8.906 9.417C8.503 9.417 8.177 9.743 8.177 10.146C8.177 10.549 8.503 10.875 8.906 10.875H9.635V13.646C9.635 14.049 9.962 14.375 10.365 14.375C10.767 14.375 11.094 14.049 11.094 13.646V10.146C11.094 9.743 10.767 9.417 10.365 9.417H8.906Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ExternalArrowIcon({ className }: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <path d="M4.5 16.667L3.333 15.5L13 5.833H7.5V4.167H15.833V12.5H14.167V7L4.5 16.667Z" fill="currentColor" />
    </svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <path d="M13 5L17.38 9.38C17.72 9.72 17.72 10.28 17.38 10.62L13 15" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8.88 10H16.76" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M7 3H6C4.9 3 4 3.9 4 5V15C4 16.1 4.9 17 6 17H7" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function SunIcon({ className }: IconProps) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path
        d="M8 15.333V14.667M2.814 13.185L3.286 12.713M0.667 8H1.333M2.814 2.814L3.286 3.285M8 1.333V0.667M12.714 3.285L13.185 2.814M14.667 8H15.333M12.714 12.713L13.185 13.185M12 8C12 10.209 10.209 12 8 12C5.791 12 4 10.209 4 8C4 5.79 5.791 4 8 4C10.209 4 12 5.79 12 8Z"
        stroke="currentColor"
        strokeWidth="1.333"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LaptopIcon({ className }: IconProps) {
  return (
    <svg width="16" height="15.36" viewBox="0 0 16 15.36" fill="none" className={className} aria-hidden>
      <path
        d="M13.76 10.24V5.633C13.76 4.557 13.76 4.02 13.551 3.609C13.367 3.248 13.073 2.954 12.712 2.77C12.301 2.561 11.763 2.561 10.688 2.561H5.312C4.237 2.561 3.699 2.561 3.288 2.77C2.927 2.954 2.633 3.248 2.449 3.609C2.24 4.02 2.24 4.557 2.24 5.633V10.24M13.76 10.24H2.24M13.76 10.24C14.114 10.24 14.4 10.527 14.4 10.881C14.4 11.941 13.54 12.801 12.48 12.801H3.52C2.46 12.801 1.6 11.941 1.6 10.881C1.6 10.527 1.887 10.24 2.24 10.24"
        stroke="currentColor"
        strokeWidth="1.28"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MoonIcon({ className }: IconProps) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path
        d="M14 7.977C13.232 9.193 11.877 10 10.333 10C7.94 10 6 8.06 6 5.667C6 4.123 6.807 2.768 8.023 2C8.015 2 8.008 2 8 2C4.686 2 2 4.686 2 8C2 11.314 4.686 14 8 14C11.314 14 14 11.314 14 8C14 7.992 14 7.985 14 7.977Z"
        stroke="currentColor"
        strokeWidth="1.333"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Header glyph of the Purchase Credits modal: a coin with a green "+" badge. */
export function PurchaseCreditsGlyph({ className }: IconProps) {
  return (
    <svg width="52" height="32" viewBox="0 0 52 32" fill="none" className={className} aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#EDF0F2" />
      <g transform="translate(16 16) scale(1.6) translate(-10 -10)">
        <path d={COIN_PATH} fill="#2a2d32" />
      </g>
      <circle cx="36" cy="16" r="16" fill="#EDF0F2" />
      <circle cx="36" cy="16" r="12.8" fill="#1f991f" />
      <path d="M36 10.4V21.6M30.4 16H41.6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
