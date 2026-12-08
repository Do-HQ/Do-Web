"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { useVisibleTasks } from "@/lib/task-filter";
import { useMemo, useState, type ComponentPropsWithRef, type PointerEvent as ReactPointerEvent, type ReactElement } from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfWeek,
  format,
  isToday,
  isWeekend,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { CaretLeft, CaretRight, Plus } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import { useProjectColor } from "@/lib/project-colors";
import { dayKey, fromDayKey, type CalItem, type TaskItem } from "@/lib/calendar-data";
import { parseDue } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { MonthGrid, type DayDecor } from "@/components/calendar/month-grid";
import { DragLayer, dragJustEnded, dragSource, useDrag, type DropFn } from "@/components/calendar/drag";
import { ChipWrapContext, isOverdue, tint } from "@/components/calendar/item-chip";
import { AgentMark, LiveDot, OwnerChip, PersonAvatar } from "@/components/ui/identity";
import { PriorityIcon, PRIORITY_LABEL, StatusIcon, TaskStatusIcon, statusOf, type StatusDef } from "@/components/ui/status";
import { useProjectStatuses } from "@/hooks/api/use-statuses";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsPhone } from "@/hooks/use-media";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { TaskMenu } from "./task-menu";

type View = "month" | "week" | "list";
type DatedTask = ReturnType<typeof useVisibleTasks>[number] & { dueDate?: string; startDate?: string };
type Drag = { onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void };

const WEEK = { weekStartsOn: 1 } as const;
const MAX_SPAN = 62; // days drawn for one task, so a mistaken year-long span can't flood the grid
const AFTER = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 7px, var(--hover) 7px 8px)" };

const dueOf = (t: DatedTask) => (t.dueDate ? parseISO(t.dueDate) : parseDue(t.due));
const startOf = (t: DatedTask) => (t.startDate ? parseISO(t.startDate) : undefined);
const fmt = (d: Date) => format(d, "EEE, MMM d");

/**
 * This project's tasks on a calendar.
 * - Month: tasks on their due day; tasks with a start date run as one bar
 *   across their days. Drag to move (both dates move together).
 * - Week: each task a bar across the days it runs.
 * - List: overdue, today, this week and later; the default on phones.
 * Tasks without a date wait in a tray: drag one onto a day. Click a day (or
 * its +) to add a task due then. The project's deadline is flagged and the
 * days after it are shaded. Right-click any task for everything else.
 */
export function TaskCalendar() {
  const tasks = useVisibleTasks() as DatedTask[];
  const projectId = useProject((s) => s.projectId);
  const deadlineISO = useProject((s) => s.due);
  const openTask = useProject((s) => s.openTask);
  const color = useProjectColor(projectId);
  const { setDue, setDates } = useTaskActions();
  const phone = useIsPhone();
  const [picked, setPicked] = useState<View | null>(null);
  const view: View = picked ?? (phone ? "list" : "month");
  const [cursor, setCursor] = useState(() => {
    const first = tasks.map(dueOf).find(Boolean);
    return startOfDay(first ?? new Date());
  });
  const [dir, setDir] = useState(0);
  const [adding, setAdding] = useState<Date | null>(null);

  // The project keeps its deadline as ISO or as shown ("Dec 21"), depending on where it was loaded from.
  const deadline = !deadlineISO || deadlineISO === "—" ? undefined : /^\d{4}-\d{2}-\d{2}$/.test(deadlineISO) ? parseISO(deadlineISO) : parseDue(deadlineISO);
  const dated = useMemo(() => tasks.filter((t) => dueOf(t)), [tasks]);
  const undated = useMemo(() => tasks.filter((t) => !dueOf(t)), [tasks]);
  const statuses = useProjectStatuses();
  const items = useMemo(() => monthItems(dated, projectId, color, statuses), [dated, projectId, color, statuses]);

  const go = (n: number) => {
    setDir(n);
    setCursor((c) => (view === "week" ? addWeeks(c, n) : addMonths(startOfMonth(c), n)));
  };
  const today = () => {
    setDir(0);
    setCursor(startOfDay(new Date()));
  };

  // Moving a task: by whole days, so a multi-day task keeps its length. An undated task gets the day as its due date.
  const drop: DropFn = (item, target) => {
    if (item.kind !== "task") return;
    const t = item.task as DatedTask;
    const day = fromDayKey(target.day);
    const due = dueOf(t);
    const start = startOf(t);
    if (!due) {
      setDue(t.id, day);
      toast.success(`${t.key} is now due ${fmt(day)}`, { action: { label: "Undo", onClick: () => setDue(t.id, null) } });
      return;
    }
    const delta = differenceInCalendarDays(day, item.date);
    if (delta === 0) return;
    const nextDue = addDays(due, delta);
    const nextStart = start ? addDays(start, delta) : null;
    setDates(t.id, nextStart, nextDue);
    toast.success(nextStart ? `${t.key} now runs ${format(nextStart, "MMM d")} – ${format(nextDue, "MMM d")}` : `${t.key} is now due ${fmt(nextDue)}`, {
      action: { label: "Undo", onClick: () => setDates(t.id, start ?? null, due) },
    });
  };

  const decor = (day: Date): DayDecor | undefined => {
    if (!deadline) return undefined;
    const k = differenceInCalendarDays(day, deadline);
    if (k === 0) return { label: "Deadline" };
    if (k > 0) return { after: true };
    return undefined;
  };

  // Every chip in this calendar: the preview on hover and the task menu on right-click.
  const wrap = (i: CalItem, chip: ReactElement) =>
    i.kind === "task" ? (
      <TaskMenu task={i.task}>
        <TaskPreview task={i.task as DatedTask}>{chip}</TaskPreview>
      </TaskMenu>
    ) : (
      chip
    );

  const label = view === "week" ? weekLabel(cursor) : format(cursor, "MMMM yyyy");

  return (
    <div className="flex flex-col gap-3 pt-2">
      <DragLayer />
      <div className="flex flex-wrap items-center gap-1">
        {view !== "list" && (
          <>
            <Button variant="ghost" size="icon-sm" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => go(-1)} className="size-7">
              <CaretLeft size={14} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => go(1)} className="size-7">
              <CaretRight size={14} />
            </Button>
          </>
        )}
        {/* Enter-only so nothing exits during hydration. */}
        <motion.span key={view === "list" ? "list" : label} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={springSoft} className="ml-1 font-medium">
          {view === "list" ? "Coming up" : label}
        </motion.span>
        {deadline && <span className="ml-2 hidden text-[12px] text-faint sm:inline">Deadline {fmt(deadline)}</span>}
        <span className="flex-1" />
        {view !== "list" && (
          <Button variant="soft" size="sm" onClick={today}>
            Today
          </Button>
        )}
        <ViewSwitch value={view} onChange={setPicked} />
      </div>

      <AnimatePresence initial={false}>{adding && <AddOnDay key={dayKey(adding)} day={adding} onDone={() => setAdding(null)} />}</AnimatePresence>

      <ChipWrapContext.Provider value={wrap}>
        <div className={cn("flex flex-col gap-4", view !== "list" && undated.length > 0 && "xl:flex-row xl:items-start")}>
          <div className="min-w-0 flex-1">
            {view === "month" && dated.length === 0 && (
              <p className="mb-2 text-[13px] text-faint">
                No dates yet. Click a day to add a task, or drag one in from No date.
              </p>
            )}
            {view === "month" && (
              <MonthGrid
                month={startOfMonth(cursor)}
                dir={dir}
                items={items}
                onOpen={(i) => i.kind === "task" && openTask(i.task.id)}
                onDrop={drop}
                onCreate={setAdding}
                decor={decor}
              />
            )}
            {view === "week" && (
              <TaskWeek week={startOfWeek(cursor, WEEK)} tasks={dated} color={color} projectId={projectId} deadline={deadline} onDrop={drop} onCreate={setAdding} />
            )}
            {view === "list" && <TaskAgenda tasks={tasks} deadline={deadline} />}
          </div>
          {view !== "list" && <NoDateTray tasks={undated} projectId={projectId} color={color} onDrop={drop} />}
        </div>
      </ChipWrapContext.Provider>
    </div>
  );
}

function weekLabel(d: Date) {
  const s = startOfWeek(d, WEEK);
  const e = endOfWeek(d, WEEK);
  return s.getMonth() === e.getMonth() ? `${format(s, "MMM d")} – ${format(e, "d, yyyy")}` : `${format(s, "MMM d")} – ${format(e, "MMM d, yyyy")}`;
}

function ViewSwitch({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  return (
    <div role="tablist" aria-label="Calendar view" className="ml-1 flex rounded-[8px] bg-hover-soft p-0.5">
      {(["month", "week", "list"] as View[]).map((v) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={cn("relative h-7 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors", value === v ? "text-ink" : "text-muted hover:text-ink")}
        >
          {value === v && <motion.span layoutId="task-cal-view" transition={springSoft} className="absolute inset-0 rounded-[6px] bg-bg dark:bg-selected" />}
          <span className="relative">{v === "month" ? "Month" : v === "week" ? "Week" : "List"}</span>
        </button>
      ))}
    </div>
  );
}

/** Calendar items for the month grid: one chip on the due day, or one per day of a task that starts earlier. */
function monthItems(tasks: DatedTask[], projectId: string, color: string, statuses: StatusDef[]): CalItem[] {
  const spans: TaskItem[] = [];
  const singles: TaskItem[] = [];
  for (const t of tasks) {
    const due = dueOf(t)!;
    const start = startOf(t);
    const base = { kind: "task" as const, title: t.title, projectId, color, task: t, rich: true, statusIcon: statusOf(t, statuses).icon };
    if (!start || differenceInCalendarDays(due, start) <= 0) {
      singles.push({ ...base, id: t.id, date: due });
      continue;
    }
    const days = eachDayOfInterval({ start, end: due }).slice(0, MAX_SPAN);
    days.forEach((d, i) =>
      spans.push({
        ...base,
        id: `${t.id}:${dayKey(d)}`,
        date: d,
        seg: i === 0 ? "start" : i === days.length - 1 ? "end" : "mid",
        lead: i === 0 || d.getDay() === 1,
      }),
    );
  }
  // Bars first, earliest start first, so a bar keeps the same row across its days.
  spans.sort((a, b) => (startOf(a.task)?.getTime() ?? 0) - (startOf(b.task)?.getTime() ?? 0) || a.task.id.localeCompare(b.task.id));
  return [...spans, ...singles];
}

/**
 * A small card on hover: what the task is, who has it, and when. Anything an
 * outer wrapper hands it (the task menu's handlers and ref) goes on to the chip.
 */
function TaskPreview({ task: t, children, ...pass }: { task: DatedTask; children: ReactElement } & ComponentPropsWithRef<"button">) {
  const due = dueOf(t);
  const start = startOf(t);
  const late = isOverdue({ kind: "task", id: t.id, date: due ?? new Date(), title: t.title, color: "", projectId: t.projectId, task: t });
  const status = statusOf(t, useProjectStatuses());
  return (
    <Tooltip delayDuration={450}>
      <TooltipTrigger asChild {...pass}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="top" className="w-[260px] rounded-xl p-3 text-[13px]">
        <span className="flex items-center gap-2 text-[11px] text-faint">
          <span className="tabular-nums">{t.key}</span>
          <StatusIcon status={t.status} icon={status.icon} size={11} />
          <span className="max-w-[110px] truncate">{status.name}</span>
          {t.priority > 0 && (
            <>
              <PriorityIcon priority={t.priority} />
              {PRIORITY_LABEL[t.priority]}
            </>
          )}
        </span>
        <p className="mt-1.5 text-pretty font-medium leading-snug text-ink">{t.title}</p>
        {t.label && (
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
            <span className="size-1.5 shrink-0 rounded-full bg-disabled" />
            <span className="truncate">{t.label}</span>
          </p>
        )}
        {t.live && t.status !== "done" && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-accent-ink">
            <LiveDot />
            {t.live}
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-3 text-[12px]">
          <OwnerChip owner={t.owner} />
          <span className={cn("shrink-0 tabular-nums", late ? "text-warn-ink" : "text-muted")}>
            {start && due && start < due ? `${format(start, "MMM d")} – ${format(due, "MMM d")}` : due ? format(due, "EEE, MMM d") : "No date"}
            {late && " · overdue"}
          </span>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

/** "New task due Thu, Dec 4": type, press Enter. */
function AddOnDay({ day, onDone }: { day: Date; onDone: () => void }) {
  const { add } = useTaskActions();
  const [value, setValue] = useState("");
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={springSoft} className="overflow-hidden">
      <div className="flex h-10 items-center gap-2.5 rounded-[10px] bg-hover-soft px-3">
        <Plus size={13} className="text-faint" />
        <label htmlFor="cal-add" className="shrink-0 text-[13px] text-muted">
          New task due <span className="font-medium text-ink">{fmt(day)}</span>
        </label>
        <input
          id="cal-add"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && value.trim()) {
              add(value.trim(), undefined, { due: day });
              setValue("");
            }
            if (e.key === "Escape") onDone();
          }}
          onBlur={() => !value.trim() && onDone()}
          placeholder="Task name, then Enter"
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
        />
        <button type="button" onClick={onDone} className="text-[12px] text-faint hover:text-ink">
          Done
        </button>
      </div>
    </motion.div>
  );
}

/** Tasks without a date. Drag one onto a day to schedule it, or right-click it. */
function NoDateTray({ tasks, projectId, color, onDrop }: { tasks: DatedTask[]; projectId: string; color: string; onDrop: DropFn }) {
  const openTask = useProject((s) => s.openTask);
  const statuses = useProjectStatuses();
  if (!tasks.length) return null;
  return (
    <aside aria-label="Tasks without a date" className="flex flex-col gap-1.5 rounded-[14px] bg-float/70 p-2 dark:bg-hover-soft xl:sticky xl:top-16 xl:w-[248px] xl:shrink-0">
      <p className="px-1.5 pb-0.5 pt-1 text-[12px] font-medium text-ink">
        No date <span className="tabular-nums text-faint">{tasks.length}</span>
      </p>
      <p className="px-1.5 pb-1 text-[11px] text-faint">Drag a task onto a day to schedule it.</p>
      <div className="flex max-h-[420px] flex-col gap-1 overflow-y-auto">
        {tasks.map((t) => {
          const item: TaskItem = { kind: "task", id: `tray:${t.id}`, date: startOfDay(new Date()), title: t.title, projectId, color, task: t, rich: true };
          return (
            <TaskMenu key={t.id} task={t}>
              <button
                type="button"
                {...dragSource(item, onDrop)}
                onClick={() => !dragJustEnded() && openTask(t.id)}
                className="flex min-w-0 cursor-grab select-none items-center gap-2 rounded-[9px] bg-bg px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-hover-soft active:cursor-grabbing dark:bg-hover dark:hover:bg-selected"
              >
                <TaskStatusIcon task={t} statuses={statuses} size={12} />
                <span className="min-w-0 flex-1 truncate text-ink-2">{t.title}</span>
                <OwnerMark owner={t.owner} />
              </button>
            </TaskMenu>
          );
        })}
      </div>
    </aside>
  );
}

function OwnerMark({ owner }: { owner: DatedTask["owner"] }) {
  if (owner.kind === "agent") return <AgentMark size={12} agent={owner} />;
  if (owner.kind === "person" && owner.id) return <PersonAvatar user={{ ...owner, name: owner.fullName ?? owner.name }} size={15} />;
  return null;
}

/** A week: each task a bar across the days it runs, in rows so bars never overlap. */
function TaskWeek({
  week,
  tasks,
  color,
  projectId,
  deadline,
  onDrop,
  onCreate,
}: {
  week: Date;
  tasks: DatedTask[];
  color: string;
  projectId: string;
  deadline?: Date;
  onDrop: DropFn;
  onCreate: (d: Date) => void;
}) {
  const openTask = useProject((s) => s.openTask);
  const statuses = useProjectStatuses();
  const days = eachDayOfInterval({ start: week, end: addDays(week, 6) });
  const end = days[6]!;

  // Bars that touch this week, clipped to it, packed into rows.
  const bars = useMemo(() => {
    const out: { t: DatedTask; from: number; to: number; clipStart: boolean; clipEnd: boolean; row: number }[] = [];
    const rows: number[] = []; // last column used in each row
    const list = tasks
      .map((t) => ({ t, s: startOf(t) ?? dueOf(t)!, e: dueOf(t)! }))
      .filter(({ s, e }) => e >= week && s <= end)
      .sort((a, b) => a.s.getTime() - b.s.getTime() || b.e.getTime() - a.e.getTime());
    for (const { t, s, e } of list) {
      const from = Math.max(0, differenceInCalendarDays(s, week));
      const to = Math.min(6, differenceInCalendarDays(e, week));
      let row = rows.findIndex((last) => last < from);
      if (row === -1) row = rows.push(-1) - 1;
      rows[row] = to;
      out.push({ t, from, to, clipStart: s < week, clipEnd: e > end, row });
    }
    return { out, rows: rows.length };
  }, [tasks, week, end]);

  const over = useDrag((s) => (s.item ? s.over?.day : null));
  // While anything is dragged, bars let the pointer through to the days under them (the drop targets).
  const dragging = useDrag((s) => s.phase === "drag");

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-7 pb-1.5">
        {days.map((d) => {
          const isDeadline = deadline && differenceInCalendarDays(d, deadline) === 0;
          return (
            <span key={d.toISOString()} className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 px-2">
              <span className={cn("text-[12px]", isToday(d) ? "font-medium text-accent-ink" : isWeekend(d) ? "text-ghost" : "text-faint")}>{format(d, "EEE")}</span>
              <span className={cn("text-[15px] font-semibold tabular-nums", isToday(d) ? "text-accent-ink" : "text-ink")}>{format(d, "d")}</span>
              {isDeadline && <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-accent-ink">Deadline</span>}
            </span>
          );
        })}
      </div>
      <div className="relative border-t border-rule">
        {/* Day columns: drop targets, click to add a task due that day. */}
        <div className="grid grid-cols-7" style={{ minHeight: Math.max(280, bars.rows * 34 + 64) }}>
          {days.map((d, i) => {
            const k = dayKey(d);
            const after = deadline && differenceInCalendarDays(d, deadline) > 0;
            return (
              <div
                key={k}
                data-drop-day={k}
                onClick={() => onCreate(d)}
                className={cn(
                  "group/day relative border-rule transition-colors",
                  i < 6 && "border-r",
                  isWeekend(d) && "bg-hover-soft/60",
                  isToday(d) && "bg-accent-soft/25",
                  over === k && "bg-accent-soft/60",
                )}
                style={after && over !== k ? AFTER : undefined}
              >
                <span aria-hidden className="absolute bottom-2 right-2 inline-flex size-6 items-center justify-center rounded-[6px] text-faint opacity-0 transition-opacity group-hover/day:opacity-100">
                  <Plus size={12} />
                </span>
              </div>
            );
          })}
        </div>
        {/* Bars, on top. */}
        <div className="pointer-events-none absolute inset-x-0 top-2 grid grid-cols-7 gap-y-1" style={{ gridAutoRows: "30px" }}>
          {bars.out.map(({ t, from, to, clipStart, clipEnd, row }) => {
            const item: TaskItem = { kind: "task", id: `week:${t.id}`, date: addDays(week, from), title: t.title, projectId, color, task: t, rich: true };
            const late = isOverdue(item);
            const drag = dragSource(item, onDrop) as Drag;
            return (
              <TaskMenu key={t.id} task={t}>
                <TaskPreview task={t}>
                  <button
                    type="button"
                    // A bar moves by the days between where it was grabbed and where it's dropped.
                    onPointerDown={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      const span = to - from + 1;
                      item.date = addDays(week, from + Math.min(span - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * span))));
                      drag.onPointerDown?.(e);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!dragJustEnded()) openTask(t.id);
                    }}
                    style={{ gridColumn: `${from + 1} / ${to + 2}`, gridRow: row + 1, background: tint(color, late ? 10 : 15) }}
                    className={cn(
                      dragging ? "pointer-events-none" : "pointer-events-auto",
                      "flex min-w-0 cursor-grab select-none items-center gap-1.5 px-2 text-left text-[12px] transition-[filter] hover:brightness-[0.97] active:cursor-grabbing dark:hover:brightness-125",
                      clipStart ? "ml-0 rounded-l-none" : "ml-1 rounded-l-[7px]",
                      clipEnd ? "mr-0 rounded-r-none" : "mr-1 rounded-r-[7px]",
                    )}
                  >
                    <TaskStatusIcon task={t} statuses={statuses} size={11} />
                    <span className={cn("min-w-0 flex-1 truncate font-medium", t.status === "done" ? "text-faint line-through" : late ? "text-warn-ink" : "text-ink")}>{t.title}</span>
                    {t.priority >= 3 && t.status !== "done" && <PriorityIcon priority={t.priority} />}
                    <OwnerMark owner={t.owner} />
                  </button>
                </TaskPreview>
              </TaskMenu>
            );
          })}
        </div>
      </div>
      {bars.out.length === 0 && <p className="pt-3 text-[12px] text-faint">Nothing scheduled this week. Click a day to add a task, or drag one in from No date.</p>}
    </div>
  );
}

/** Overdue, today, this week, later and no date: the calendar as a list (the default on phones). */
function TaskAgenda({ tasks, deadline }: { tasks: DatedTask[]; deadline?: Date }) {
  const openTask = useProject((s) => s.openTask);
  const statuses = useProjectStatuses();
  const now = startOfDay(new Date());
  const weekEnd = endOfWeek(now, WEEK);
  const open = tasks.filter((t) => t.status !== "done");
  const groups: { name: string; tone?: "warn"; list: DatedTask[] }[] = [
    { name: "Overdue", tone: "warn", list: [] },
    { name: "Today", list: [] },
    { name: "This week", list: [] },
    { name: "Later", list: [] },
    { name: "No date", list: [] },
  ];
  for (const t of open) {
    const due = dueOf(t);
    const g = !due ? 4 : due < now ? 0 : differenceInCalendarDays(due, now) === 0 ? 1 : due <= weekEnd ? 2 : 3;
    groups[g]!.list.push(t);
  }
  for (const g of groups.slice(0, 4)) g.list.sort((a, b) => dueOf(a)!.getTime() - dueOf(b)!.getTime());
  const shown = groups.filter((g) => g.list.length);

  if (!shown.length) return <p className="py-3 text-faint">Nothing left to do here.</p>;
  return (
    <div className="flex flex-col gap-5">
      {deadline && <p className="text-[12px] text-faint sm:hidden">Deadline {fmt(deadline)}</p>}
      {shown.map((g) => (
        <section key={g.name} className="flex flex-col">
          <h3 className={cn("mb-1 flex items-center gap-2 px-1 text-[13px] font-medium", g.tone === "warn" ? "text-warn-ink" : "text-ink")}>
            {g.name} <span className="tabular-nums text-[11px] font-normal text-faint">{g.list.length}</span>
          </h3>
          <div className="-mx-2 flex flex-col">
            {g.list.map((t) => {
              const due = dueOf(t);
              const start = startOf(t);
              return (
                <TaskMenu key={t.id} task={t}>
                  <button type="button" onClick={() => openTask(t.id)} className="flex min-h-10 min-w-0 items-center gap-2.5 rounded-[9px] px-2 text-left transition-colors hover:bg-hover-soft">
                    <TaskStatusIcon task={t} statuses={statuses} />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{t.title}</span>
                    <OwnerMark owner={t.owner} />
                    <span className={cn("w-[92px] shrink-0 text-right tabular-nums text-[12px]", g.tone === "warn" ? "text-warn-ink" : "text-faint")}>
                      {!due ? "—" : start && start < due ? `${format(start, "MMM d")} – ${format(due, start.getMonth() === due.getMonth() ? "d" : "MMM d")}` : format(due, "EEE, MMM d")}
                    </span>
                  </button>
                </TaskMenu>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
