"use client";

import { motion } from "motion/react";
import { Check } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AgentMark } from "@/components/ui/identity";
import { AGENT_COLOR_NAMES, AgentIcon, FACE_ICONS, OBJECT_ICONS, agentColor, agentColorVars, agentInk, agentTint, iconLabel } from "@/lib/agent-look";
import { cn } from "@/lib/utils";

type Look = { color: string; icon: string };

/**
 * The agent's face, big. Admins click it to pick a color and an icon;
 * everyone else just sees it.
 */
export function AgentLookPicker({ id, name, look, muted, editable, onChange }: { id: string; name: string; look: Look; muted?: boolean; editable: boolean; onChange: (l: Partial<Look>) => void }) {
  const mark = <AgentMark size={48} muted={muted} look={{ ...look, seed: id }} />;
  if (!editable) return mark;
  const color = agentColor(look.color, id);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <motion.button
          type="button"
          aria-label={`Change how the ${name} agent looks`}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          {mark}
        </motion.button>
      </PopoverTrigger>
      <PopoverContent className="w-[292px] p-3">
        <div className="flex flex-col gap-3.5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[12px] font-medium text-faint">Color</legend>
            <div className="grid grid-cols-6 gap-1.5">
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
                    className="group relative inline-flex size-9 items-center justify-center rounded-[10px] outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/40"
                  >
                    <span className="size-6 rounded-full bg-[var(--agent)] dark:bg-[var(--agent-dark)]" />
                    {on && <Check size={12} weight="bold" className="absolute text-white" />}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <IconGrid title="Characters" icons={FACE_ICONS} current={look.icon} color={color} onPick={(icon) => onChange({ icon })} />
          <IconGrid title="Objects" icons={["", ...OBJECT_ICONS]} current={look.icon} color={color} onPick={(icon) => onChange({ icon })} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function IconGrid({ title, icons, current, color, onPick }: { title: string; icons: string[]; current: string; color: ReturnType<typeof agentColor>; onPick: (icon: string) => void }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-[12px] font-medium text-faint">{title}</legend>
      <div className="grid grid-cols-6 gap-1.5" style={agentColorVars(color)}>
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
                "inline-flex size-9 items-center justify-center rounded-[10px] outline-none transition-colors active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/40",
                on ? cn(agentTint, agentInk) : "text-muted hover:bg-hover hover:text-ink",
              )}
            >
              <AgentIcon icon={icon} size={20} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
