"use client";

import type { ReactNode } from "react";
import { useDirectoryNames } from "@/lib/directory";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let cache: { key: string; re: RegExp | null; agents: Set<string> } | null = null;

/**
 * One regex for every name that can be mentioned in this workspace (its
 * agents and members, longest names first). Components that draw mentions
 * subscribe to useDirectoryNames so they redraw when the names arrive.
 */
function matcher() {
  const { agents, people } = useDirectoryNames.getState();
  const key = `${agents.join("|")}#${people.join("|")}`;
  if (cache?.key === key) return cache;
  const names = [...new Set([...agents, ...people])].sort((a, b) => b.length - a.length);
  cache = { key, re: names.length ? new RegExp(`@(${names.map(escape).join("|")})(?![\\w-])`, "g") : null, agents: new Set(agents) };
  return cache;
}

/** Who a message mentions. */
export function findMentions(text: string): { agents: string[]; people: string[] } {
  const { re, agents } = matcher();
  const out = { agents: [] as string[], people: [] as string[] };
  if (!re) return out;
  for (const m of text.matchAll(re)) {
    const name = m[1]!;
    const list = agents.has(name) ? out.agents : out.people;
    if (!list.includes(name)) list.push(name);
  }
  return out;
}

/** Message text with mentions drawn as soft accent pills. */
export function renderMentions(text: string): ReactNode {
  const { re } = matcher();
  if (!re) return text;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <span key={at} className="rounded-[5px] bg-accent-soft px-1 py-px font-medium text-accent-ink">
        @{m[1]}
      </span>,
    );
    last = at + m[0].length;
  }
  if (last === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}


/** Text with its mentions drawn; redraws when the workspace's names load or change. */
export function Mentions({ text }: { text: string }) {
  useDirectoryNames();
  return <>{renderMentions(text)}</>;
}
