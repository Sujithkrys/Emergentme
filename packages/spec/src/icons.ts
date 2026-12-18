/**
 * Icon names a feature card may use.
 *
 * Convention: lucide icon names in **kebab-case**, exactly as lucide lists them
 * (the names `lucide-react/dynamic` accepts). Every name was checked against
 * lucide-react 1.91.0. To get the React component, convert with
 * `iconComponentName(name)` ("chart-line" -> "ChartLine") and read it from
 * `import * as icons from "lucide-react"`.
 */
export const ICONS = [
  "sparkles",
  "zap",
  "bot",
  "brain",
  "wand-sparkles",
  "rocket",
  "shield-check",
  "lock",
  "key-round",
  "chart-line",
  "chart-bar",
  "chart-pie",
  "trending-up",
  "gauge",
  "activity",
  "clock",
  "timer",
  "calendar",
  "bell",
  "mail",
  "message-square",
  "users",
  "file-text",
  "file-check",
  "receipt",
  "wallet",
  "credit-card",
  "landmark",
  "database",
  "cloud",
  "workflow",
  "layers",
  "layout-dashboard",
  "search",
  "filter",
  "link",
  "globe",
  "mic",
  "languages",
  "plug",
  "code",
  "list-checks",
  "target",
  "circle-check",
  "refresh-cw",
  "inbox",
] as const;

export type IconName = (typeof ICONS)[number];

/** "chart-line" -> "ChartLine", "refresh-cw" -> "RefreshCw" (lucide-react export name). */
export function iconComponentName(name: IconName | string): string {
  return name
    .split("-")
    .map((part) => (part.length ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join("");
}
