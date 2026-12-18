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

/** Where the mentions are in a text: "@Ada Obi" from `at` to `end`, and whether it's an agent. */
export function mentionRanges(text: string): { at: number; end: number; name: string; agent: boolean }[] {
  const { re, agents } = matcher();
  if (!re) return [];
  return [...text.matchAll(re)].map((m) => ({ at: m.index!, end: m.index! + m[0].length, name: m[1]!, agent: agents.has(m[1]!) }));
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

const URL_RE = /https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/g;

/** A link's short label: the site and the start of its path ("google.com/calendar/…"). */
function shortLink(href: string): string {
  try {
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname.replace(/\/$/, "");
    if (!path) return host;
    const first = path.split("/").filter(Boolean)[0] ?? "";
    return path.length > first.length + 1 || u.search ? `${host}/${first}/…` : `${host}${path}`;
  } catch {
    return href.slice(0, 40) + "…";
  }
}

/** Plain text with its web addresses as short links, so a long URL can't push the page wide. */
export function linkify(text: string, keyBase = 0): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <a key={`l${keyBase + at}`} href={m[0]} target="_blank" rel="noreferrer" title={m[0]} className="break-all text-accent-ink underline-offset-2 hover:underline">
        {shortLink(m[0])}
      </a>,
    );
    last = at + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Message text with mentions drawn as soft accent pills, and links made short and clickable. */
export function renderMentions(text: string): ReactNode {
  const { re } = matcher();
  if (!re) return linkify(text);
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(...linkify(text.slice(last, at), last));
    parts.push(
      <span key={at} className="rounded-[5px] bg-accent-soft px-1 py-px font-medium text-accent-ink">
        @{m[1]}
      </span>,
    );
    last = at + m[0].length;
  }
  if (last === 0) return linkify(text);
  if (last < text.length) parts.push(...linkify(text.slice(last), last));
  return parts;
}


/** Text with its mentions drawn; redraws when the workspace's names load or change. */
export function Mentions({ text }: { text: string }) {
  useDirectoryNames();
  return <>{renderMentions(text)}</>;
}
