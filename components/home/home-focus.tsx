"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CaretRight, CheckCircle } from "@/components/ui/icons";
import { StatusIcon } from "@/components/ui/status";
import { ProjectMark } from "@/components/ui/project-dot";
import { AgentMark } from "@/components/ui/identity";
import { useFocus } from "@/hooks/api/use-insights";
import type { ApiImpact, insightService } from "@/services/insights";
import { type } from "@/components/ui/page";
import { rise, springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useUi } from "@/lib/ui-store";
import { Empty } from "@/components/ui/empty";

type FocusItem = Awaited<ReturnType<typeof insightService.focus>>[number];

const LEVEL: Record<ApiImpact["level"], { label: string; text: string; dot: string }> = {
  high: { label: "At risk", text: "text-warn-ink", dot: "bg-warn-ink" },
  medium: { label: "Watch", text: "text-accent-ink", dot: "bg-accent" },
  low: { label: "On track", text: "text-faint", dot: "bg-ghost" },
};

/** How much a slip would cost, as plain words with a dot: no pill, no fill. */
export function RiskLabel({ level, className }: { level: ApiImpact["level"]; className?: string }) {
  const l = LEVEL[level];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium", l.text, className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", l.dot)} />
      {l.label}
    </span>
  );
}

/** When it's due, the way you'd say it. */
export function dueWords(dueIn: number | null) {
  if (dueIn === null) return "No date";
  if (dueIn < -1) return `${-dueIn} days late`;
  if (dueIn === -1) return "1 day late";
  if (dueIn === 0) return "Today";
  if (dueIn === 1) return "Tomorrow";
  return `In ${dueIn} days`;
}

/** One line about your week, for the greeting: what's at risk and what's coming. */
export function useFocusSummary(): string | null {
  const { data } = useFocus();
  if (!data) return null;
  const high = data.filter((i) => i.impact.level === "high").length;
  const late = data.filter((i) => (i.impact.dueIn ?? 1) < 0).length;
  const soon = data.filter((i) => i.impact.dueIn !== null && i.impact.dueIn >= 0 && i.impact.dueIn <= 6).length;
  if (!data.length) return "You have no open tasks. Anything assigned to you shows up here, with what it holds up.";
  const parts: string[] = [];
  if (late) parts.push(`${late} of your tasks ${late === 1 ? "is" : "are"} late`);
  else if (high) parts.push(`${high} of your tasks ${high === 1 ? "needs" : "need"} attention first`);
  if (soon) parts.push(`${soon} ${soon === 1 ? "is" : "are"} due this week`);
  return parts.length ? `${parts.join(", and ")}.`.replace(/^./, (c) => c.toUpperCase()) : "Your tasks are on track.";
}

/**
 * Your open tasks, most pressing first, each with what a slip would cost:
 * the label says how much it matters, the line says why, and opening it shows
 * the reasons. Worked out from dates, so it reads the same without AI.
 */
export function HomeFocus() {
  const { data, isPending } = useFocus();
  const items = (data ?? []) as FocusItem[];
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 5);
  const closed = useUi((s) => s.focusClosed);
  const setClosed = useUi((s) => s.setFocusClosed);

  return (
    <motion.section variants={rise} aria-labelledby="focus-h" className="flex flex-col">
      <h2 id="focus-h" className="mb-2">
        <button
          type="button"
          aria-expanded={!closed}
          aria-controls="focus-body"
          onClick={() => setClosed(!closed)}
          className="group -mx-1.5 flex items-baseline gap-2 rounded-[7px] px-1.5 transition-colors hover:bg-hover-soft"
        >
          <span className={type.section}>Your focus</span>
          <span className="tabular-nums text-[11px] text-ghost">{items.length}</span>
          <motion.span
            aria-hidden
            animate={{ rotate: closed ? 0 : 90 }}
            transition={springSoft}
            className="inline-flex self-center text-faint transition-colors group-hover:text-ink"
          >
            <CaretRight size={10} />
          </motion.span>
        </button>
      </h2>
      <AnimatePresence initial={false}>
        {!closed && (
          <motion.div
            id="focus-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={springSoft}
            className="-mx-2.5 overflow-hidden px-2.5"
          >
            {isPending ? (
              <div aria-hidden className="flex flex-col gap-2 py-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="skeleton h-12 rounded-[10px]" style={{ opacity: 1 - i * 0.3 }} />
                ))}
              </div>
            ) : items.length === 0 ? (
              <Empty icon={CheckCircle} title="Nothing on your plate">
                When a task is assigned to you, it shows up here with what it holds up, most pressing first.
              </Empty>
            ) : (
              <div className="-mx-2.5 flex flex-col">
                {shown.map((i) => (
                  <FocusRow key={i.task.id} item={i} />
                ))}
                {items.length > 5 && (
                  <button type="button" onClick={() => setAll((v) => !v)} className="mx-2.5 mt-1 self-start text-[12px] text-muted hover:text-ink">
                    {all ? "Show fewer" : `Show all ${items.length}`}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function FocusRow({ item: { task: t, project, impact: im } }: { item: FocusItem }) {
  const [open, setOpen] = useState(false);
  const late = im.dueIn !== null && im.dueIn < 0;
  return (
    <div className="flex flex-col rounded-[10px] transition-colors hover:bg-hover-soft">
      <div className="flex min-w-0 items-start gap-3 px-2.5 py-2">
        <span className="mt-[3px] inline-flex">
          <StatusIcon status={t.status} />
        </span>
        <Link href={`/p/${t.projectId}?task=${t.id}`} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium text-ink">{t.title}</span>
            <RiskLabel level={im.level} />
          </span>
          <span className="line-clamp-2 text-pretty text-[13px] text-muted">{im.headline}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-faint">
            <ProjectMark projectId={t.projectId} size={11} />
            <span className="truncate">{project}</span>
          </span>
        </Link>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn("tabular-nums text-[12px]", late ? "font-medium text-warn-ink" : "text-muted")}>{dueWords(im.dueIn)}</span>
          {im.points.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] text-faint transition-colors hover:bg-hover hover:text-ink"
            >
              Why
              <motion.span animate={{ rotate: open ? 90 : 0 }} transition={springSoft} className="inline-flex">
                <CaretRight size={10} />
              </motion.span>
            </button>
          )}
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={springSoft} className="overflow-hidden">
            <ImpactPoints impact={im} projectId={t.projectId} className="pb-3 pl-[38px] pr-2.5" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The reasons behind an impact, and the tasks that wait on it. Shared with the task panel. */
export function ImpactPoints({ impact: im, projectId, className }: { impact: ApiImpact; projectId: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-col gap-1 text-[13px] text-ink-2">
        {im.points.map((p) => (
          <li key={p} className="flex gap-2">
            <span aria-hidden className="mt-[9px] size-1 shrink-0 rounded-full bg-ghost" />
            <span className="text-pretty">{p}</span>
          </li>
        ))}
      </ul>
      {im.waiting.length > 0 && (
        <div className="flex flex-col">
          <span className="pb-1 text-[12px] text-faint">Waiting on it</span>
          <div className="-mx-2 flex flex-col">
            {im.waiting.slice(0, 6).map((w) => (
              <Link
                key={w.id}
                href={`/p/${projectId}?task=${w.id}`}
                className="flex h-8 min-w-0 items-center gap-2.5 rounded-[8px] px-2 text-[13px] transition-colors hover:bg-hover-soft"
              >
                <span className="w-11 shrink-0 tabular-nums text-[11px] text-ghost">{w.key}</span>
                <span className="min-w-0 flex-1 truncate text-ink-2">{w.title}</span>
                {w.owner.kind === "agent" && <AgentMark size={12} agent={{ id: w.owner.id ?? "", name: w.owner.name ?? "" }} />}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
