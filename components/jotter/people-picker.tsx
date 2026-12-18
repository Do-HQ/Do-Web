"use client";

import { useEffect, useMemo, useState } from "react";
import { searchDirectory, useDirectory } from "@/lib/directory";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { cn } from "@/lib/utils";

export type Mentionable = { kind: "person" | "agent"; id: string; name: string; avatarVersion?: string; detail?: string };

/**
 * Who you can @mention, under the caret while you type "@ad…": the
 * workspace's people first, then its agents. Driven from the text box: it
 * forwards arrows, Enter, Tab and Escape here, like the task picker.
 */
export function PeoplePicker({ query, onPick, onClose }: { query: string; onPick: (m: Mentionable) => void; onClose: () => void }) {
  const dir = useDirectory();
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const people: Mentionable[] = searchDirectory(dir.people, q, 6).map((p) => ({
      kind: "person",
      id: p.id,
      name: p.name,
      avatarVersion: p.avatarVersion,
      detail: p.id === dir.meId ? "You" : p.title || undefined,
    }));
    const agents: Mentionable[] = dir.agents
      .filter((a) => !q || a.name.toLowerCase().split(" ").some((w) => w.startsWith(q)) || a.name.toLowerCase().startsWith(q))
      .slice(0, 4)
      .map((a) => ({ kind: "agent", id: a.id, name: a.name, detail: a.job || "Agent" }));
    return [...people, ...agents];
  }, [dir, query]);

  const [pick, setPick] = useState({ q: query, i: 0 });
  const active = pick.q === query ? Math.min(pick.i, Math.max(0, list.length - 1)) : 0;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = Math.max(0, Math.min(list.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
        setPick({ q: query, i: n });
      } else if ((e.key === "Enter" || e.key === "Tab") && list[active]) {
        e.preventDefault();
        e.stopPropagation();
        onPick(list[active]!);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [list, active, query, onPick, onClose]);

  return (
    <div className="flex w-[260px] flex-col overflow-hidden rounded-[14px] bg-float" data-ui data-scrolls>
      <div role="listbox" aria-label="Mention someone" className="max-h-[260px] overflow-y-auto p-1">
        {list.length === 0 && <p className="px-2.5 py-2 text-[12px] text-faint">{dir.ready ? "No one by that name." : "Loading…"}</p>}
        {list.map((m, i) => (
          <button
            key={`${m.kind}:${m.id}`}
            type="button"
            role="option"
            aria-selected={i === active}
            onPointerDown={(e) => e.preventDefault()}
            onMouseEnter={() => setPick({ q: query, i })}
            onClick={() => onPick(m)}
            className={cn("flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[13px]", i === active && "bg-float-item")}
          >
            {m.kind === "agent" ? (
              <AgentMark size={18} agent={{ name: m.name }} />
            ) : (
              <PersonAvatar user={{ id: m.id, name: m.name, avatarVersion: m.avatarVersion }} size={18} />
            )}
            <span className="min-w-0 flex-1 truncate text-ink">{m.name}</span>
            {m.detail && <span className="max-w-[90px] shrink-0 truncate text-[11px] text-faint">{m.detail}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A mention, as it shows in text: the same soft pill as in chat. */
export const MENTION_CLASS = "rounded-[5px] bg-accent-soft px-[0.25em] py-px font-medium text-accent-ink";
