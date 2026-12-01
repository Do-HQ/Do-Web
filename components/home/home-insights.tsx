"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "motion/react";
import {
  addDays,
  differenceInCalendarDays,
  format,
  startOfDay,
} from "date-fns";
import { useCalendarItems, type CalItem } from "@/lib/calendar-data";
import { useAgentActivity } from "@/hooks/api/use-agents";
import type { ApiAgentActivity } from "@/lib/api/types";
import { AgentMark, LiveDot } from "@/components/ui/identity";
import { StatusIcon } from "@/components/ui/status";
import { ProjectMark } from "@/components/ui/project-dot";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Warning } from "@/components/ui/icons";
import { type } from "@/components/ui/page";
import { rise } from "@/lib/motion";
import { cn } from "@/lib/utils";

const DAYS = 7;

/** A task that's past its due date and not done. */
const overdue = (i: CalItem, today: Date) =>
  i.kind === "task" && i.task.status !== "done" && i.date < today;

/**
 * The week at a glance on Home: four numbers, what's coming up in the next
 * seven days (meetings, tasks due and scheduled agent runs), how busy each of
 * those days is, and what each agent got done this week.
 */
export function HomeInsights() {
  const items = useCalendarItems();
  const agents = useAgentActivity().data?.agents;

  const today = startOfDay(new Date());
  const end = addDays(today, DAYS);
  const upcoming = useMemo(
    () =>
      items.filter(
        (i) =>
          i.date >= today &&
          i.date < end &&
          !(i.kind === "task" && i.task.status === "done"),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- today changes once a day; items drive this
    [items],
  );
  const late = items.filter((i) => overdue(i, today)).length;
  const dueWeek = upcoming.filter((i) => i.kind === "task").length;
  const doneWeek = agents?.reduce((n, a) => n + a.doneWeek, 0) ?? 0;
  const working = agents?.filter((a) => a.working && !a.paused).length ?? 0;

  return (
    // A container: the layout follows the section's own width (the sidebar and chat take space), not the window's.
    <motion.section
      variants={rise}
      aria-labelledby="week-h"
      className="@container flex flex-col gap-5"
    >
      <div className="flex items-baseline gap-2">
        <h2 id="week-h" className={type.section}>
          This week
        </h2>
        <span className="flex-1" />
        <Button asChild variant="quiet" size="sm">
          <Link href="/calendar">Open calendar</Link>
        </Button>
      </div>

      {/* Short labels so each stays on one line; two by two when narrow. */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 @[620px]:grid-cols-4">
        <Stat label="Done by agents" value={doneWeek} />
        <Stat label="Due this week" value={dueWeek} />
        <Stat label="Overdue" value={late} warn={late > 0} />
        <Stat
          label="Agents working"
          value={working}
          live={working > 0}
          href="/agents"
        />
      </div>

      <div className="grid gap-x-12 gap-y-10 @[760px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ComingUp items={upcoming} today={today} />
        <div className="flex flex-col gap-8">
          <WeekLoad items={upcoming} today={today} />
          <AgentOutput agents={agents} />
        </div>
      </div>
    </motion.section>
  );
}

function Stat({
  label,
  value,
  href,
  warn,
  live,
}: {
  label: string;
  value: number;
  href?: string;
  warn?: boolean;
  live?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "flex items-center gap-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular-nums",
          warn ? "text-warn-ink" : "text-ink",
        )}
      >
        {value}
        {warn && <Warning size={14} aria-hidden />}
        {live && <LiveDot />}
      </span>
      <span className="truncate text-[12px] text-muted">{label}</span>
    </>
  );
  // Plain figures, no tiles: a quiet row that reads at a glance.
  const cls =
    "-mx-2 flex min-w-0 flex-col gap-1.5 rounded-lg px-2 py-1.5 transition-colors";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-hover")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const dayName = (d: Date, today: Date) => {
  const k = differenceInCalendarDays(d, today);
  return k === 0 ? "Today" : k === 1 ? "Tomorrow" : format(d, "EEEE, MMM d");
};

/** The next few days, by day: meetings with their times, tasks due, and agent runs. Kept short; the calendar has the rest. */
function ComingUp({ items, today }: { items: CalItem[]; today: Date }) {
  const groups = useMemo(() => {
    const m = new Map<string, { day: Date; list: CalItem[] }>();
    for (const i of items) {
      const k = format(i.date, "yyyy-MM-dd");
      const g = m.get(k) ?? { day: i.date, list: [] };
      g.list.push(i);
      m.set(k, g);
    }
    return [...m.values()];
  }, [items]);
  const shown = groups.slice(0, 3);
  const rest =
    items.length - shown.reduce((n, g) => n + Math.min(3, g.list.length), 0);

  return (
    <div className="flex min-w-0 flex-col">
      <h3 className="mb-2 text-[13px] font-medium text-ink">Coming up</h3>
      {shown.length === 0 ? (
        <p className="py-2 text-faint">
          Nothing scheduled in the next seven days.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {shown.map((g) => (
            <div key={g.day.toISOString()} className="flex flex-col">
              <p className="pb-1 text-[12px] text-faint">
                {dayName(g.day, today)}
              </p>
              <div className="-mx-2 flex flex-col">
                {g.list.slice(0, 3).map((i) => (
                  <UpcomingRow key={i.id} item={i} />
                ))}
              </div>
            </div>
          ))}
          {rest > 0 && (
            <Link
              href="/calendar"
              className="self-start text-[12px] text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              {rest} more in the calendar
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** One line: a meeting's time or a task's status, the title, and the project it belongs to. */
function UpcomingRow({ item: i }: { item: CalItem }) {
  const href = i.projectId
    ? i.kind === "task"
      ? `/p/${i.projectId}?task=${i.task.id}`
      : `/p/${i.projectId}`
    : "/calendar";
  return (
    <Link
      href={href}
      className="flex h-8 min-w-0 items-center gap-2.5 rounded-[8px] px-2 transition-colors hover:bg-hover-soft"
    >
      <span className="inline-flex w-4 shrink-0 justify-center">
        {i.kind === "task" ? (
          <StatusIcon status={i.task.status} size={13} />
        ) : i.kind === "run" ? (
          <AgentMark size={12} />
        ) : (
          <span
            aria-hidden
            className="h-3.5 w-[3px] rounded-full"
            style={{ background: i.color }}
          />
        )}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          i.kind === "event" ? "font-medium text-ink" : "text-ink-2",
        )}
      >
        {i.title}
      </span>
      {i.kind !== "task" && (
        <span className="shrink-0 tabular-nums text-[12px] text-faint">
          {i.time}
        </span>
      )}
      {i.projectId && <ProjectMark projectId={i.projectId} size={12} />}
    </Link>
  );
}

/** How much lands on each of the next seven days: one column per day, its parts on hover. */
function WeekLoad({ items, today }: { items: CalItem[]; today: Date }) {
  const days = Array.from({ length: DAYS }, (_, k) => {
    const d = addDays(today, k);
    const on = items.filter((i) => differenceInCalendarDays(i.date, d) === 0);
    return {
      d,
      total: on.length,
      tasks: on.filter((i) => i.kind === "task").length,
      events: on.filter((i) => i.kind === "event").length,
      runs: on.filter((i) => i.kind === "run").length,
    };
  });
  const max = Math.max(1, ...days.map((x) => x.total));
  const busiest = days.reduce((a, b) => (b.total > a.total ? b : a), days[0]!);

  return (
    <div className="flex flex-col">
      <h3 className="text-[13px] font-medium text-ink">Next 7 days</h3>
      <p className="mb-3 text-[12px] text-muted">
        {busiest.total
          ? `Busiest: ${dayName(busiest.d, today)}, with ${busiest.total} ${busiest.total === 1 ? "thing" : "things"}.`
          : "A clear week so far."}
      </p>
      <div
        role="img"
        aria-label={days
          .map((x) => `${format(x.d, "EEEE")}: ${x.total}`)
          .join(", ")}
        className="grid h-[92px] grid-cols-7 items-end gap-2"
      >
        {days.map((x) => (
          <Tooltip key={x.d.toISOString()} delayDuration={100}>
            <TooltipTrigger asChild>
              {/* The hit area is the whole column, not just the bar. */}
              <div className="group flex h-full cursor-default flex-col items-center justify-end gap-1.5">
                <span className="tabular-nums text-[11px] text-faint opacity-0 transition-opacity group-hover:opacity-100">
                  {x.total}
                </span>
                <span
                  className={cn(
                    "w-full max-w-[28px] rounded-t-[4px] transition-colors",
                    x.total ? "bg-accent/75 group-hover:bg-accent" : "bg-hover",
                  )}
                  style={{
                    height: x.total
                      ? `${Math.max(6, (x.total / max) * 60)}px`
                      : "2px",
                  }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="px-2.5 py-1.5">
              <span className="font-medium text-ink">
                {dayName(x.d, today)}
              </span>
              <br />
              {x.total
                ? [
                    x.tasks && `${x.tasks} due`,
                    x.events &&
                      `${x.events} ${x.events === 1 ? "meeting" : "meetings"}`,
                    x.runs &&
                      `${x.runs} agent ${x.runs === 1 ? "run" : "runs"}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Nothing scheduled"}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-2 border-t border-rule pt-1.5">
        {days.map((x, k) => (
          <span
            key={k}
            className={cn(
              "text-center text-[11px]",
              k === 0 ? "font-medium text-accent-ink" : "text-faint",
            )}
          >
            {k === 0 ? "Today" : format(x.d, "EEE")}
          </span>
        ))}
      </div>
    </div>
  );
}

/** What each agent finished this week, most first. */
function AgentOutput({ agents }: { agents: ApiAgentActivity[] | undefined }) {
  // Only agents that finished something; the rest would just be empty bars.
  const list = (agents ?? [])
    .filter((a) => !a.paused && a.doneWeek > 0)
    .sort((a, b) => b.doneWeek - a.doneWeek)
    .slice(0, 4);
  const max = Math.max(1, ...list.map((a) => a.doneWeek));
  if (!agents?.length) return null;
  const top = list[0] ?? { name: "", doneWeek: 0 };
  return (
    <div className="flex flex-col">
      <h3 className="text-[13px] font-medium text-ink">Done by agents</h3>
      <p className="mb-3 text-[12px] text-muted">
        {top.doneWeek
          ? `${top.name} finished the most this week.`
          : "No agent work finished yet this week."}
      </p>
      {/* Bars only when there's something to compare. */}
      {top.doneWeek > 0 && (
        <div className="flex flex-col gap-2">
          {list.map((a) => (
            <Tooltip key={a.id} delayDuration={100}>
              <TooltipTrigger asChild>
                <Link
                  href="/agents"
                  className="group grid grid-cols-[minmax(0,120px)_minmax(0,1fr)_28px] items-center gap-3 rounded-md"
                >
                  <span className="flex min-w-0 items-center gap-2 text-[13px] text-ink-2">
                    <AgentMark size={14} agent={a} />
                    <span className="truncate">{a.name}</span>
                  </span>
                  <span className="h-2 rounded-full bg-hover">
                    <span
                      className="block h-full rounded-full bg-accent/75 transition-colors group-hover:bg-accent"
                      style={{
                        width: `${(a.doneWeek / max) * 100}%`,
                        minWidth: a.doneWeek ? 6 : 0,
                      }}
                    />
                  </span>
                  <span className="text-right tabular-nums text-[12px] text-muted">
                    {a.doneWeek}
                  </span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="top" className="px-2.5 py-1.5">
                <span className="font-medium text-ink">{a.name}</span>
                <br />
                {a.doneWeek} done · {a.waiting} waiting on people · {a.approved}{" "}
                of {a.reviewed} approved
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      )}
    </div>
  );
}
