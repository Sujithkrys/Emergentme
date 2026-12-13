"use client";

import { Fragment, type ReactNode } from "react";

/**
 * Minimal markdown for director replies: paragraphs (blank-line separated), "- " bullet lists,
 * "1. " numbered lists, **bold** and [links](url). Typography follows the reference chat:
 * 15px / 28px Inter, 12px between blocks, 6px between list items.
 */
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="grid grid-cols-1 gap-3 break-words text-[15px] font-[480] leading-7 text-[#212121]">
      {parseBlocks(text).map((b, i) => {
        if (b.kind === "ul")
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 leading-7">
              {b.lines.map((l, j) => (
                <li key={j} className="leading-7">
                  {inline(l)}
                </li>
              ))}
            </ul>
          );
        if (b.kind === "ol")
          return (
            <ol key={i} className="list-decimal space-y-1.5 pl-5 leading-7">
              {b.lines.map((l, j) => (
                <li key={j} className="leading-7">
                  {inline(l)}
                </li>
              ))}
            </ol>
          );
        return (
          <p key={i} className="leading-7">
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

type Block = { kind: "p" | "ul" | "ol"; lines: string[] };

const UL = /^\s*[-*]\s+/;
const OL = /^\s*\d+[.)]\s+/;

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    let cur: Block | null = null;
    for (const raw of chunk.split("\n")) {
      if (!raw.trim()) continue;
      const kind: Block["kind"] = UL.test(raw) ? "ul" : OL.test(raw) ? "ol" : "p";
      const line = kind === "ul" ? raw.replace(UL, "") : kind === "ol" ? raw.replace(OL, "") : raw.trim();
      if (!cur || cur.kind !== kind) {
        cur = { kind, lines: [] };
        blocks.push(cur);
      }
      cur.lines.push(line);
    }
  }
  // Lists separated only by blank lines continue the same list.
  return blocks.reduce<Block[]>((acc, b) => {
    const prev = acc[acc.length - 1];
    if (prev && b.kind !== "p" && prev.kind === b.kind) prev.lines.push(...b.lines);
    else acc.push(b);
    return acc;
  }, []);
}

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of s.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(s.slice(last, at));
    if (m[1] !== undefined) {
      out.push(
        <strong key={k++} className="font-semibold">
          {inline(m[1])}
        </strong>,
      );
    } else {
      const href = m[3];
      const local = href.startsWith("#");
      out.push(
        <a
          key={k++}
          href={href}
          target={local ? undefined : "_blank"}
          rel={local ? undefined : "noreferrer"}
          onClick={local ? (e) => e.preventDefault() : undefined}
          className="underline underline-offset-2 hover:opacity-80"
        >
          {m[2]}
        </a>,
      );
    }
    last = at + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
