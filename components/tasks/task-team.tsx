"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { same, useTaskActions } from "@/hooks/api/use-tasks";
import type { Owner, Task } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PeopleCommand, type PickChoice } from "@/components/ui/people-picker";
import { AgentMark, OwnerChip, PersonAvatar } from "@/components/ui/identity";
import { Tip } from "@/components/ui/tooltip";
import { X } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** How many people and agents can help on one task (the server's limit too). */
const MAX_HELPERS = 10;

const hasLead = (o: Owner) => o.kind === "agent" || (o.kind === "person" && !!o.id);
const nameOf = (o: Owner) => (o.kind === "pending" ? "" : o.kind === "person" ? (o.fullName ?? o.name) : o.name);

/**
 * What picking someone does on a task: the first becomes the lead, the rest
 * help; picking a helper again takes them off. Shared by the picker and the
 * task's right-click menu.
 */
export function useTeamPick(task: Task) {
  const a = useTaskActions();
  const team = (t: Task) => ({ lead: hasLead(t.owner) ? t.owner : null, helpers: t.helpers ?? [] });
  const { lead, helpers } = team(task);
  const selected = [lead, ...helpers].filter((o): o is Owner => !!o).map(nameOf);
  // Each change starts from the task as it is now, so quick picks in a row all count.
  const now = () => team(a.current(task.id) ?? task);
  const pick = (c: PickChoice) => {
    const { lead, helpers } = now();
    if (c.kind === "unassign") return a.setTeam(task.id, null, helpers);
    const who = a.resolvePick(c);
    if (!who) return;
    if (lead && same(who, lead)) return;
    if (helpers.some((h) => same(h, who))) return a.setTeam(task.id, lead, helpers.filter((h) => !same(h, who)));
    if (!lead) return a.setTeam(task.id, who, helpers);
    if (helpers.length >= MAX_HELPERS) return toast.info(`Up to ${MAX_HELPERS} people and agents can help on a task.`);
    a.setTeam(task.id, lead, [...helpers, who]);
  };
  return {
    lead,
    helpers,
    selected,
    pick,
    makeLead: (h: Owner) => {
      const { lead, helpers } = now();
      a.setTeam(task.id, h, [...helpers.filter((x) => !same(x, h)), ...(lead ? [lead] : [])]);
    },
    remove: (h: Owner) => {
      const { lead, helpers } = now();
      a.setTeam(task.id, lead, helpers.filter((x) => !same(x, h)));
    },
  };
}

function Mark({ owner, size = 16 }: { owner: Owner; size?: number }) {
  if (owner.kind === "agent") return <AgentMark size={size - 2} agent={owner} />;
  if (owner.kind === "person") return <PersonAvatar user={{ ...owner, name: owner.fullName ?? owner.name }} size={size} />;
  return <AgentMark size={size - 2} muted />;
}

/** The people and agents helping, as overlapping marks: three, then "+N". */
export function HelperStack({ helpers, size = 18, className }: { helpers: Owner[]; size?: number; className?: string }) {
  if (!helpers.length) return null;
  const shown = helpers.slice(0, 3);
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)} aria-label={`With ${helpers.map(nameOf).join(", ")}`}>
      {shown.map((h, i) => (
        <span
          key={h.kind === "pending" ? i : h.id}
          className={cn("inline-flex items-center justify-center rounded-full bg-bg ring-2 ring-bg", i > 0 && "-ml-1.5")}
          style={{ width: size, height: size }}
        >
          <Mark owner={h} size={size - 2} />
        </span>
      ))}
      {helpers.length > 3 && <span className="ml-1 tabular-nums text-[11px] text-faint">+{helpers.length - 3}</span>}
    </span>
  );
}

/** The lead's chip, then the helpers' marks, with everyone's names on hover. */
export function TeamChip({ task, className }: { task: Task; className?: string }) {
  const helpers = task.helpers ?? [];
  const chip = (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <OwnerChip owner={task.owner} className="min-w-0" />
      <HelperStack helpers={helpers} size={16} />
    </span>
  );
  if (!helpers.length) return chip;
  return (
    <Tip label={`${hasLead(task.owner) ? nameOf(task.owner) + " leads, with " : "With "}${helpers.map(nameOf).join(", ")}`}>
      {chip}
    </Tip>
  );
}

/**
 * Assign a task: its lead and the people and agents helping. The team is
 * listed at the top (make someone else the lead, or take a helper off), and
 * the search below adds people. It stays open to add several.
 */
export function TeamPicker({ task, children, align = "start" }: { task: Task; children: React.ReactNode; align?: "start" | "end" }) {
  const t = useTeamPick(task);
  const [open, setOpen] = useState(false);
  // Inside a dialog, render in the dialog so its list can scroll (as the people picker does).
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const row = "group/row flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-ink";
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setContainer(trigger.current?.closest<HTMLElement>("[role=dialog]") ?? null);
      }}
    >
      <PopoverTrigger asChild ref={trigger}>
        {children}
      </PopoverTrigger>
      <PopoverContent
        container={container}
        align={align}
        // Never taller than the room on screen; the team and the search scroll inside it.
        className="flex max-h-[min(520px,var(--radix-popover-content-available-height))] w-[300px] flex-col overflow-y-auto overscroll-contain"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {open && (
          <>
            {(t.lead || t.helpers.length > 0) && (
              <div className="mb-1 flex flex-col border-b border-float-item pb-1.5">
                {t.lead && (
                  <div className={row}>
                    <Mark owner={t.lead} />
                    <span className="min-w-0 flex-1 truncate">{nameOf(t.lead)}</span>
                    <span className="text-[11px] text-faint">Lead</span>
                  </div>
                )}
                {t.helpers.map((h) => (
                  <div key={h.kind === "pending" ? "p" : h.id} className={cn(row, "hover:bg-float-item")}>
                    <Mark owner={h} />
                    <span className="min-w-0 flex-1 truncate">{nameOf(h)}</span>
                    <button
                      type="button"
                      onClick={() => t.makeLead(h)}
                      className="rounded-md px-1.5 py-0.5 text-[11px] text-muted opacity-0 transition-opacity hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100 max-sm:opacity-100"
                    >
                      Make lead
                    </button>
                    <button
                      type="button"
                      aria-label={`Take ${nameOf(h)} off this task`}
                      onClick={() => t.remove(h)}
                      className="inline-flex size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {!t.helpers.length && <p className="px-2 pb-0.5 pt-1 text-[11px] text-ghost">Add more people or agents to help</p>}
              </div>
            )}
            <PeopleCommand
              selected={t.selected}
              unassign={!!t.lead}
              placeholder={t.lead ? "Add someone to help…" : "Assign to…"}
              clearOnPick
              onPick={t.pick}
            />
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
