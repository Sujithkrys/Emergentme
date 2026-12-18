/**
 * Lucide icons used by the blocks. Feature-card icons cover every name in @mintframe/spec ICONS;
 * the UI icons are fixed glyphs for chrome, composer, cursor states.
 * Explicit imports keep the bundle small and let the type-checker verify every name.
 */
import React from "react";
import type { IconName } from "@mintframe/spec";
import {
  Activity, ArrowUp, Bell, Bot, Brain, Calendar, ChartBar, ChartLine, ChartPie, Check, ChevronDown, CircleAlert,
  CircleCheck, Clock, Cloud, Code, CreditCard, Database, Ellipsis, FileCheck, FileText, Filter, Gauge, Globe, Inbox,
  KeyRound, Landmark, Languages, Layers, LayoutDashboard, Link, ListChecks, Lock, Mail, MessageSquare, Mic, Paperclip,
  Plug, Plus, Receipt, RefreshCw, Rocket, Search, ShieldCheck, Sparkles, Target, Timer, TrendingUp, Users, Wallet,
  WandSparkles, Workflow, Zap, House, Settings, Folder, Star, Hash, Send, Share2, Download, Circle, Pencil, Type,
  type LucideIcon,
} from "lucide-react";

export const FEATURE_ICONS: Record<IconName, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  bot: Bot,
  brain: Brain,
  "wand-sparkles": WandSparkles,
  rocket: Rocket,
  "shield-check": ShieldCheck,
  lock: Lock,
  "key-round": KeyRound,
  "chart-line": ChartLine,
  "chart-bar": ChartBar,
  "chart-pie": ChartPie,
  "trending-up": TrendingUp,
  gauge: Gauge,
  activity: Activity,
  clock: Clock,
  timer: Timer,
  calendar: Calendar,
  bell: Bell,
  mail: Mail,
  "message-square": MessageSquare,
  users: Users,
  "file-text": FileText,
  "file-check": FileCheck,
  receipt: Receipt,
  wallet: Wallet,
  "credit-card": CreditCard,
  landmark: Landmark,
  database: Database,
  cloud: Cloud,
  workflow: Workflow,
  layers: Layers,
  "layout-dashboard": LayoutDashboard,
  search: Search,
  filter: Filter,
  link: Link,
  globe: Globe,
  mic: Mic,
  languages: Languages,
  plug: Plug,
  code: Code,
  "list-checks": ListChecks,
  target: Target,
  "circle-check": CircleCheck,
  "refresh-cw": RefreshCw,
  inbox: Inbox,
};

export const UI_ICONS = {
  arrowUp: ArrowUp,
  bell: Bell,
  check: Check,
  checkCircle: CircleCheck,
  alert: CircleAlert,
  chevronDown: ChevronDown,
  ellipsis: Ellipsis,
  globe: Globe,
  mic: Mic,
  paperclip: Paperclip,
  plus: Plus,
  search: Search,
  sparkles: Sparkles,
  house: House,
  settings: Settings,
  folder: Folder,
  star: Star,
  hash: Hash,
  send: Send,
  share: Share2,
  download: Download,
  circle: Circle,
  inbox: Inbox,
  users: Users,
  calendar: Calendar,
  chart: ChartLine,
  layout: LayoutDashboard,
  file: FileText,
  pencil: Pencil,
  type: Type,
  clock: Clock,
  receipt: Receipt,
  mail: Mail,
} satisfies Record<string, LucideIcon>;

export type UiIconName = keyof typeof UI_ICONS;

/** Nav icons cycle through a neutral set so sidebars look real without inventing meaning. */
export const NAV_ICON_CYCLE: UiIconName[] = ["house", "inbox", "chart", "users", "folder", "settings"];

export const Icon: React.FC<{
  name: UiIconName | IconName;
  size: number;
  color: string;
  stroke?: number;
  /** 0..1 stroke draw-in (uses dash offset). */
  draw?: number;
  style?: React.CSSProperties;
}> = ({ name, size, color, stroke = 2, draw = 1, style }) => {
  const Cmp: LucideIcon = (UI_ICONS as Record<string, LucideIcon>)[name] ?? FEATURE_ICONS[name as IconName] ?? Circle;
  const dash = draw < 1 ? { strokeDasharray: 64, strokeDashoffset: 64 * (1 - draw) } : {};
  return (
    <Cmp
      size={size}
      color={color}
      strokeWidth={stroke}
      absoluteStrokeWidth={false}
      style={{ flexShrink: 0, display: "block", ...dash, ...style }}
    />
  );
};
