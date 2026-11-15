"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Check, MagnifyingGlass } from "@/components/ui/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AgentMark } from "@/components/ui/identity";
import {
  AGENT_COLOR_NAMES,
  AgentIcon,
  ICON_GROUPS,
  agentColor,
  agentColorVars,
  agentInk,
  agentTint,
  iconLabel,
} from "@/lib/agent-look";
import { cn } from "@/lib/utils";

type Look = { color: string; icon: string };

/**
 * The agent's face, big. Admins click it to pick a color and an icon;
 * everyone else just sees it.
 */
export function AgentLookPicker({
  id,
  name,
  look,
  muted,
  editable,
  onChange,
}: {
  id: string;
  name: string;
  look: Look;
  muted?: boolean;
  editable: boolean;
  onChange: (l: Partial<Look>) => void;
}) {
  const mark = (
    <AgentMark size={36} muted={muted} look={{ ...look, seed: id }} />
  );
  const [q, setQ] = useState("");
  if (!editable) return mark;
  const color = agentColor(look.color, id);
  const query = q.trim().toLowerCase();
  const groups = ICON_GROUPS.map((g) => ({
    ...g,
    icons: query
      ? g.icons.filter((i) => iconLabel(i).toLowerCase().includes(query))
      : g.icons,
  })).filter((g) => g.icons.length);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <motion.button
          type="button"
          aria-label={`Change how ${name} looks`}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          {mark}
        </motion.button>
      </PopoverTrigger>
      {/* As tall as the screen allows (up to 640px); only the icons scroll, so color and search stay in view. */}
      <PopoverContent
        collisionPadding={12}
        className="flex max-h-[min(640px,var(--radix-popover-content-available-height))] w-[min(456px,calc(100vw-24px))] flex-col p-4"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3.5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[12px] font-medium text-faint">
              Color
            </legend>
            <div className="grid grid-cols-12 gap-1">
              {AGENT_COLOR_NAMES.map((c) => {
                const on = c === color;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={on}
                    onClick={() => onChange({ color: c })}
                    style={agentColorVars(c)}
                    className="group relative inline-flex aspect-square w-full items-center justify-center rounded-[10px] outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/40"
                  >
                    <span className="size-[70%] rounded-full bg-[var(--agent)] dark:bg-[var(--agent-dark)]" />
                    {on && (
                      <Check
                        size={12}
                        weight="bold"
                        className="absolute text-white"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="flex h-8 items-center gap-2 rounded-[9px] bg-hover-soft px-2.5 focus-within:bg-hover">
            <MagnifyingGlass size={13} className="text-faint" />
            <span className="sr-only">Search icons</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search icons"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
            />
          </label>
          <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-1">
            {groups.map((g) => (
              <IconGrid
                key={g.title}
                title={g.title}
                icons={g.icons}
                current={look.icon}
                color={color}
                onPick={(icon) => onChange({ icon })}
              />
            ))}
            {groups.length === 0 && (
              <p className="py-4 text-center text-faint">
                No icons match “{q}”.
              </p>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function IconGrid({
  title,
  icons,
  current,
  color,
  onPick,
}: {
  title: string;
  icons: string[];
  current: string;
  color: ReturnType<typeof agentColor>;
  onPick: (icon: string) => void;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-[12px] font-medium text-faint">
        {title}
      </legend>
      <div className="grid grid-cols-9 gap-1" style={agentColorVars(color)}>
        {icons.map((icon) => {
          const on = icon === current;
          return (
            <button
              key={icon || "glyph"}
              type="button"
              title={iconLabel(icon)}
              aria-label={iconLabel(icon)}
              aria-pressed={on}
              onClick={() => onPick(icon)}
              className={cn(
                "inline-flex aspect-square w-full items-center justify-center rounded-[10px] outline-none transition-colors active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/40",
                on
                  ? cn(agentTint, agentInk)
                  : "text-muted hover:bg-hover hover:text-ink",
              )}
            >
              <AgentIcon icon={icon} size={22} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
