"use client";

import { Copyright, Globe, Mail, MessageCircle, Rss } from "lucide-react";
import { BRAND } from "@/config/brand";
import DotMatrixText from "./DotMatrixText";

interface Props {
  /** "Keep creating" CTA: brings the main composer back into view */
  onKeepCreating: () => void;
}

const COLUMNS: { title: string; links: string[] }[] = [
  { title: "Product", links: ["Templates", "Pricing", "What's new", "Help center"] },
  { title: "Company", links: ["About", "Careers", "Contact", "Press kit"] },
  { title: "Legal", links: ["Terms of service", "Privacy policy", "Cookie policy"] },
];

const SOCIALS = [
  { label: "Email", Icon: Mail },
  { label: "Website", Icon: Globe },
  { label: "Community", Icon: MessageCircle },
  { label: "Blog feed", Icon: Rss },
];

export default function HomeFooter({ onKeepCreating }: Props) {
  return (
    <div className="relative">
      {/* Big closing CTA */}
      <section className="relative mt-[184px] overflow-hidden pb-[320px] pt-[80px]">
        <div className="relative z-20 flex flex-col items-center">
          <div className="flex flex-col items-center gap-[16px]">
            <h2 className="whitespace-nowrap text-[80px] font-medium leading-[80px] tracking-[-0.025em] text-[#1a1a1a]">
              Start creating with
            </h2>
            <h2 className="flex h-[72px] items-center">
              <DotMatrixText text={BRAND.name} pitch={7.75} radius={3.7} color="#00c95c" />
            </h2>
          </div>
          <button
            type="button"
            onClick={onKeepCreating}
            className="relative mt-[56px] flex items-center gap-[12px] rounded-full bg-[#111] px-[56px] py-[16px] text-[16px] font-semibold leading-[24px] tracking-[0.4px] text-white shadow-[0_19px_41px_rgba(0,0,0,0.08),0_75px_75px_rgba(0,0,0,0.08),0_169px_101px_rgba(0,0,0,0.05)] transition-colors before:absolute before:inset-0 before:-z-10 before:-m-[4px] before:rounded-full before:border before:border-[#e3e5e8] before:bg-white/60 hover:bg-[#2a2a2a] active:translate-y-px"
          >
            Keep creating
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="flex min-h-[200px] w-full flex-col bg-[#fafbfc] px-[80px] pb-[24px] pt-[120px]">
        <div className="flex min-h-[447px] justify-between gap-[48px] border-b-[0.8px] border-[rgba(229,232,235,0.3)] py-[80px]">
          <div className="max-w-[470px]">
            <p className="flex h-[32px] items-center text-[28px] font-semibold leading-none tracking-[-0.04em] text-[#1c1c1c]">
              {BRAND.name.toLowerCase()}
            </p>
            <p className="mt-[24px] text-[15px] font-medium leading-[24px] text-[rgba(42,45,50,0.5)]">
              Turn your brand story into video. Chat with your {BRAND.agentName.toLowerCase()}, who
              scripts, storyboards and cuts every scene from the first idea to the final render.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap gap-x-[64px] gap-y-[40px]">
            {COLUMNS.map((col) => (
              <div key={col.title} className="min-w-[94px]">
                <h3 className="mb-[8px] text-[16px] font-medium leading-[24px] text-[#2a2d32]">{col.title}</h3>
                <ul className="space-y-[8px]">
                  {col.links.map((l) => (
                    <li key={l} className="h-[25px]">
                      <button
                        type="button"
                        className="whitespace-nowrap text-[15px] font-medium leading-[24px] text-[rgba(42,45,50,0.5)] transition-colors duration-200 hover:text-[#2a2d32]"
                      >
                        {l}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="relative flex w-full items-start justify-center pt-[24px]">
          <p className="absolute left-0 flex items-center gap-[8px] font-mono text-[12px] uppercase leading-[20px] tracking-[1.2px] text-[rgba(42,45,50,0.4)]">
            Copyright
            <Copyright size={18} strokeWidth={1.2} aria-hidden />
            {BRAND.name} 2026
          </p>
          <p className="max-w-[293px] text-center font-mono text-[12px] uppercase leading-[20px] tracking-[1.2px] text-[rgba(42,45,50,0.4)]">
            Made for storytellers, brands and everyone in between
          </p>
          <div className="absolute right-0 flex gap-[16px]">
            {SOCIALS.map(({ label, Icon }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                className="grid h-[28px] w-[28px] place-items-center text-[rgba(42,45,50,0.4)] transition-colors duration-200 hover:text-[#2a2d32]"
              >
                <Icon size={20} strokeWidth={1.6} />
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
