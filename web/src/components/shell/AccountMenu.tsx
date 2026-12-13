"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import clsx from "clsx";
import { ArrowLeftRight, Cable, Check, ChevronRight, GitBranch, Globe, Info, MessagesSquare } from "lucide-react";
import {
  CardIcon,
  CoinIcon,
  ExternalArrowIcon,
  HelpSquareIcon,
  LaptopIcon,
  LogoutIcon,
  MoonIcon,
  PersonIcon,
  StarsIcon,
  SunIcon,
} from "./icons";
import { ACCOUNT, LANGUAGES } from "./data";
import { toast } from "./toast";

type Theme = "light" | "system" | "dark";
const THEMES: { id: Theme; label: string; Icon: (p: { className?: string }) => ReactNode }[] = [
  { id: "light", label: "Switch to light theme", Icon: SunIcon },
  { id: "system", label: "Switch to system theme", Icon: LaptopIcon },
  { id: "dark", label: "Switch to dark theme", Icon: MoonIcon },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onBuyCredits: () => void;
  anchorRef: RefObject<HTMLElement | null>;
}

const ITEM =
  "flex w-full items-center justify-between gap-2 rounded-[8px] p-[8px] text-[14px] font-medium text-[#2e3133] transition-colors ease-in-out";

function ItemLabel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[#8a9299] transition-transform ease-in-out group-hover/rotate:-rotate-12">
        {icon}
      </span>
      <span className="leading-[21px]">{children}</span>
    </div>
  );
}

export default function AccountMenu({ open, onClose, onBuyCredits, anchorRef }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<Theme>("system");
  const [langOpen, setLangOpen] = useState(false);
  const [lang, setLang] = useState<string>(LANGUAGES[0]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const mock = (label: string) => {
    onClose();
    toast(`${label} isn't available in this demo`);
  };

  const themeIndex = THEMES.findIndex((t) => t.id === theme);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Account menu"
      className="shell-menu-in fixed right-[7px] top-[60px] z-[10001] w-[279px] min-w-[260px] origin-top-right rounded-[12px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_32px_-8px_rgba(0,0,0,0.06),0_8px_16px_-4px_rgba(0,0,0,0.04)]"
    >
      {/* account header */}
      <div className="flex flex-col border-b-[0.8px] border-[#e6e9eb]">
        <div className="truncate border-b-[0.8px] border-[#e6e9eb] px-4 py-[10px] text-[14px] font-medium leading-5 text-[#8a9199]">
          {ACCOUNT.email}
        </div>
        <div className="p-4">
          <div className="flex cursor-pointer items-center gap-3">
            <div
              aria-hidden
              className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[linear-gradient(135deg,#62ecfe_0%,#2ef0b0_55%,#00ff66_100%)]"
            />
            <div className="min-w-0 max-w-[180px] flex-1">
              <h3 className="truncate text-[16px] font-semibold leading-6 text-[#2e3133]">{ACCOUNT.workspace}</h3>
              <p className="truncate text-[14px] font-medium leading-5 text-[#8a9199]">{ACCOUNT.role}</p>
            </div>
            <button
              type="button"
              aria-label="Switch workspace"
              onClick={() => mock("Switching workspaces")}
              className="rounded-lg p-2 text-[#2e3133] transition-colors duration-200 hover:bg-[#f3f4f5]"
            >
              <ArrowLeftRight className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* credits */}
      <div className="px-[8px] pt-[8px]">
        <div className="flex flex-col overflow-hidden rounded-[12px] bg-[#edeff2]">
          <div className="flex items-center justify-between p-3">
            <div className="flex items-center gap-[4px]">
              <span className="text-[15px] font-semibold leading-[22.5px] text-[#2e3133]">Credits</span>
              <span title="Credits are used for every generation" className="cursor-pointer text-[#8a9199]">
                <Info className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
            <div className="flex items-center gap-[4px] text-[#2e3133]">
              <CoinIcon />
              <span className="text-[15px] font-semibold leading-[22.5px]">{ACCOUNT.credits}</span>
            </div>
          </div>
          <div className="flex px-3 pb-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onBuyCredits();
              }}
              className="flex h-[36px] w-full items-center justify-center gap-1 rounded-[10px] bg-[#2e3133] pl-2 pr-[6px] text-[#fafbfc] shadow-[inset_0_-1.455px_0_0_rgba(0,0,0,0.2),inset_0_2.182px_3.636px_0_rgba(255,255,255,0.4)] transition-colors hover:bg-[#3b3f42]"
            >
              <CoinIcon />
              <span className="text-[14px] font-semibold leading-5 tracking-[-0.2px]">Buy Credits</span>
            </button>
          </div>
        </div>
      </div>

      {/* items */}
      <div className="flex flex-col gap-0 p-[8px]">
        <button type="button" role="menuitem" onClick={() => mock("Plan management")} className={clsx(ITEM, "!items-start hover:bg-[#f3f4f5]")}>
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[#8a9299]">
              <CardIcon />
            </span>
            <span className="min-w-0 flex-1 text-left leading-5">Manage Plan</span>
          </div>
          <span className="mt-0.5 flex h-[20px] shrink-0 items-center gap-[2px] whitespace-nowrap rounded-full border-[0.8px] border-[rgba(0,102,204,0.2)] bg-[rgba(0,102,204,0.1)] py-1 pl-1 pr-2 text-[12px] font-medium leading-[18px] text-[#0066cc]">
            <StarsIcon className="h-[15px] w-[15px]" />
            {ACCOUNT.plan}
          </span>
        </button>
        <button type="button" role="menuitem" onClick={() => mock("Connectors")} className={clsx(ITEM, "hover:bg-[#f3f4f5]")}>
          <ItemLabel icon={<Cable className="h-[18px] w-[18px]" strokeWidth={1.5} />}>Connectors</ItemLabel>
        </button>
        <button type="button" role="menuitem" onClick={() => mock("Account settings")} className={clsx(ITEM, "hover:bg-[#f3f4f5]")}>
          <ItemLabel icon={<PersonIcon />}>Account Settings</ItemLabel>
        </button>
        <div className="relative">
          <button
            type="button"
            role="menuitem"
            aria-expanded={langOpen}
            onClick={() => setLangOpen((v) => !v)}
            className={clsx(ITEM, "group/lang hover:bg-[#f3f4f5]", langOpen && "bg-[#f3f4f5]")}
          >
            <ItemLabel icon={<Globe className="h-4 w-4" strokeWidth={1.6} />}>
              <span className="flex items-center gap-0">
                Language
                <ChevronRight
                  className={clsx(
                    "h-4 w-4 text-[#2e3133] transition-opacity",
                    langOpen ? "opacity-100" : "opacity-0 group-hover/lang:opacity-100",
                  )}
                  strokeWidth={2}
                />
              </span>
            </ItemLabel>
          </button>
          {langOpen && (
            <div className="shell-menu-in absolute right-[calc(100%+12px)] top-0 w-[180px] rounded-[12px] bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_24px_32px_-8px_rgba(0,0,0,0.06)]">
              {LANGUAGES.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setLang(l);
                    setLangOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-2 py-2 text-left text-[14px] font-medium leading-5 text-[#2e3133] hover:bg-[#f3f4f5]"
                >
                  {l}
                  {lang === l && <Check className="h-4 w-4" strokeWidth={2} />}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          role="menuitem"
          onClick={() => mock("GitHub connection")}
          className={clsx(ITEM, "group gap-3 transition-all hover:bg-[rgba(31,153,31,0.06)] hover:text-[#1f991f]")}
        >
          <ItemLabel icon={<GitBranch className="h-[18px] w-[18px]" strokeWidth={1.75} />}>Connect to Github</ItemLabel>
          <ExternalArrowIcon className="shrink-0 text-[#d7dce0]" />
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => mock("Community")}
          className={clsx(ITEM, "group/rotate hover:bg-[rgba(88,101,242,0.05)] hover:text-[#5865f2]")}
        >
          <ItemLabel icon={<MessagesSquare className="h-[18px] w-[18px]" strokeWidth={1.75} />}>Community</ItemLabel>
          <ExternalArrowIcon className="shrink-0 text-[#d7dce0]" />
        </button>
        <button type="button" role="menuitem" onClick={() => mock("Help Center")} className={clsx(ITEM, "group/help hover:bg-[#f3f4f5]")}>
          <ItemLabel icon={<HelpSquareIcon />}>Help Center</ItemLabel>
          <ExternalArrowIcon className="shrink-0 text-[#d7dce0]" />
        </button>

        {/* footer */}
        <div className="mt-[8px] flex items-center justify-between border-t-[0.8px] border-[#e6e9eb] px-[8px] pt-[8px]">
          <button
            type="button"
            onClick={() => mock("Logout")}
            className="flex items-center gap-[8px] rounded-[8px] p-[8px] text-[14px] font-medium leading-5 text-[#f93956] transition-colors hover:bg-[rgba(249,57,86,0.1)]"
          >
            <LogoutIcon />
            Logout
          </button>
          <div className="relative h-[32px] w-[104px] rounded-[18px] bg-[#f3f4f5]">
            <div
              className="absolute left-0 top-[4px] h-[24px] w-[32px] rounded-[16px] bg-white shadow-[0_4px_6px_rgba(0,0,0,0.05),0_8px_24px_rgba(0,0,0,0.05)] transition-transform duration-200"
              style={{ transform: `translateX(${4 + themeIndex * 32}px)` }}
            />
            <div className="flex h-full items-center px-[4px]">
              {THEMES.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  aria-pressed={theme === id}
                  onClick={() => setTheme(id)}
                  className={clsx(
                    "relative z-10 flex h-[24px] w-[32px] items-center justify-center transition-colors",
                    theme === id ? "text-[#2e3133]" : "text-[#808080] hover:text-[#2e3133]",
                  )}
                >
                  <Icon />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
