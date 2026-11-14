"use client";

import { useEffect, useRef, useState } from "react";
import { Command } from "cmdk";
import { motion } from "motion/react";
import { useProject } from "@/lib/project-store";
import { BLOCK_MENU } from "./registry";

const ASK = "__ask_agent__";

/**
 * Inline block picker. Opens right where the block will land (no modal).
 * cmdk handles filtering + arrow keys; Enter picks the top match; when nothing
 * matches, the only item left is "Ask an agent to build …".
 */
export function SlashMenu({ afterId }: { afterId: string | null }) {
  const [query, setQuery] = useState("");
  const insert = useProject((s) => s.insertBlock);
  const close = useProject((s) => s.closeMenu);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    // Defer so the click that opened the menu doesn't immediately close it.
    const t = setTimeout(() => document.addEventListener("pointerdown", onDown), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [close]);

  const q = query.replace(/^\//, "").trim();

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: -6, scale: 0.98, height: 0 }}
      animate={{ opacity: 1, y: 0, scale: 1, height: "auto" }}
      exit={{ opacity: 0, y: -4, scale: 0.98, height: 0, transition: { duration: 0.14 } }}
      style={{ transformOrigin: "top left" }}
      className="overflow-hidden"
    >
      <Command
        label="Add a block"
        loop
        filter={(value, search, keywords) => {
          if (value === ASK) return 0.0001;
          const hay = [value, ...(keywords ?? [])].join(" ").toLowerCase();
          const s = search.replace(/^\//, "").trim().toLowerCase();
          if (!s) return 1;
          return hay.includes(s) ? (value.toLowerCase().startsWith(s) ? 1 : 0.5) : 0;
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
        className="mt-4 w-[340px] max-w-full rounded-xl bg-float p-1.5"
      >
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Search blocks, or describe one…"
          className="h-[34px] w-full rounded-[9px] bg-bg px-2.5 text-[13px] text-ink outline-none"
        />
        <Command.List className="mt-1 max-h-[360px] overflow-y-auto">
          <Command.Group heading="Blocks" className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:text-muted">
            {BLOCK_MENU.map((b) => {
              const Icon = b.icon;
              return (
                <Command.Item
                  key={b.type}
                  value={b.name}
                  keywords={b.keywords}
                  onSelect={() => insert(afterId, b.type)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[9px] px-2 py-1.5 transition-colors data-[selected=true]:bg-float-item"
                >
                  <span className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[9px] bg-bg text-ink-2">
                    <Icon size={16} />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-medium text-ink">{b.name}</span>
                    <span className="text-[12px] text-muted">{b.hint}</span>
                  </span>
                </Command.Item>
              );
            })}
          </Command.Group>
          <Command.Item
            value={ASK}
            onSelect={() => insert(afterId, "agent", q ? { prompt: q } : undefined)}
            className="mt-1 flex cursor-pointer items-center gap-2.5 rounded-[9px] px-2 py-2 text-accent-ink transition-colors data-[selected=true]:bg-float-item"
          >
            <span className="font-medium">{q ? `Ask an agent to build “${q}”` : "Describe a block and an agent builds it"}</span>
          </Command.Item>
        </Command.List>
      </Command>
    </motion.div>
  );
}
