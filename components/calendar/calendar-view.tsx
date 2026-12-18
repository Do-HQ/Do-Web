"use client";

import { useQueryClient } from "@tanstack/react-query";
import { taskService } from "@/services";
import { qk } from "@/lib/query-client";
import type { CalendarData, TimedItem } from "@/lib/calendar-data";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  addDays,
  differenceInCalendarDays,
  format,
  isToday,
  isWithinInterval,
  parseISO,
  startOfDay,
} from "date-fns";
import { toast } from "sonner";
import {
  Funnel,
  Plus,
  SidebarSimple,
  CaretLeft,
  CaretRight,
} from "@/components/ui/icons";
import {
  dayKey,
  fromDayKey,
  timeLabel,
  toHHMM,
  useCalendarItems,
  useEvents,
  type CalItem,
  type EventItem,
  type RunItem,
} from "@/lib/calendar-data";
import { useIsPhone } from "@/hooks/use-media";
import { PageBar, type } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Modal, Sheet } from "@/components/ui/dialog";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  daysOf,
  filterItems,
  rangeLabel,
  rangeOf,
  step,
  useCalendarUi,
  type CalView,
} from "./calendar-store";
import { DragLayer, type DropFn } from "./drag";
import { MonthGrid } from "./month-grid";
import { TimeGrid } from "./time-grid";
import { Agenda } from "./agenda";
import { SidePanel } from "./side-panel";
import { EventEditor, type EventDraft } from "./event-editor";
import { EventDetails } from "./event-details";
import { DayRail } from "./day-rail";

const VIEWS: { value: CalView; label: string; key: string }[] = [
  { value: "month", label: "Month", key: "M" },
  { value: "week", label: "Week", key: "W" },
  { value: "day", label: "Day", key: "D" },
  { value: "agenda", label: "Agenda", key: "A" },
];

type Selected = { item: EventItem | RunItem; anchor: HTMLElement | null };

export function CalendarView() {
  const router = useRouter();
  const qc = useQueryClient();
  const all = useCalendarItems();
  const phone = useIsPhone();
  const ui = useCalendarUi();
  const view: CalView = ui.view ?? (phone ? "agenda" : "month");

  const todayKey = format(new Date(), "yyyy-MM-dd");
  const cursor = useMemo(
    () => ui.cursor ?? parseISO(todayKey),
    [ui.cursor, todayKey],
  );

  const items = useMemo(
    () => filterItems(all, ui),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the filter fields matter
    [
      all,
      ui.hidden,
      ui.showTasks,
      ui.showMeetings,
      ui.showRuns,
      ui.onlyMine,
      ui.query,
    ],
  );
  const range = rangeOf(view, cursor, ui.weekends);
  const inRange = items.filter((i) => isWithinInterval(i.date, range));
  const hiddenByFilters =
    all.filter((i) => isWithinInterval(i.date, range)).length - inRange.length;
  const days = useMemo(
    () => daysOf(view, cursor, ui.weekends),
    [view, cursor, ui.weekends],
  );
  const rangeKey = `${view}-${dayKey(range.start)}`;

  const [sel, setSel] = useState<Selected | null>(null);
  // Keep the last item while the popover animates out.
  const [lastSel, setLastSel] = useState<Selected | null>(null);
  if (sel && sel !== lastSel) setLastSel(sel);
  const shownSel = sel ?? lastSel;
  // A click that only dismisses a popover or menu shouldn't also start a new event.
  const dismissedAt = useRef(0);
  useEffect(() => {
    const mark = (e: PointerEvent) => {
      const inside = (e.target as Element | null)?.closest?.(
        "[data-radix-popper-content-wrapper]",
      );
      if (
        !inside &&
        document.querySelector("[data-radix-popper-content-wrapper]")
      )
        dismissedAt.current = Date.now();
    };
    window.addEventListener("pointerdown", mark, true);
    return () => window.removeEventListener("pointerdown", mark, true);
  }, []);
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const go = (n: number) => ui.setCursor(step(view, cursor, n), n);
  const goToday = () => {
    const t = startOfDay(new Date());
    ui.setCursor(null, cursor > t ? -1 : cursor < t ? 1 : 0);
  };
  const pickDay = (d: Date) => ui.setCursor(d, d > cursor ? 1 : -1);
  const openDay = (d: Date) => {
    ui.setCursor(d, 0);
    ui.setView("day");
  };
  const openWeek = (d: Date) => {
    ui.setCursor(d, 0);
    ui.setView("week");
  };

  const open = (i: CalItem, anchor?: HTMLElement) => {
    if (i.kind === "task") router.push(`/p/${i.projectId}?task=${i.task.id}`);
    else setSel({ item: i, anchor: anchor ?? null });
  };

  // Arriving from ⌘K's "New event": open the editor for the next hour today.
  const createRef = useRef<(d: Date, m?: number, force?: boolean) => void>(() => {});
  useEffect(() => {
    // Already here when it's picked: ⌘K asks directly.
    const now = () => createRef.current(new Date(), undefined, true);
    window.addEventListener("squircle:new-event", now);
    const t =
      window.location.hash === "#new"
        ? setTimeout(() => {
            history.replaceState(null, "", window.location.pathname + window.location.search);
            now();
          }, 0)
        : undefined;
    return () => {
      clearTimeout(t);
      window.removeEventListener("squircle:new-event", now);
    };
  }, []);

  const create = (day: Date, startMin?: number, force = false) => {
    if (!force && Date.now() - dismissedAt.current < 400) return;
    let start = startMin;
    if (start === undefined) {
      const now = new Date();
      start = isToday(day)
        ? Math.min(20 * 60, (now.getHours() + 1) * 60)
        : 9 * 60;
    }
    const shown = Object.keys(ui.hidden).length
      ? items.find((i) => i.projectId)?.projectId
      : undefined;
    setSel(null);
    setDraft({
      title: "",
      date: dayKey(day),
      start: toHHMM(start),
      end: toHHMM(Math.min(24 * 60 - 15, start + 60)),
      projectId: shown,
      guests: [],
    });
  };

  useEffect(() => {
    createRef.current = create;
  });

  const drop: DropFn = (item, t) => {
    const day = fromDayKey(t.day);
    if (item.kind === "task") {
      const prev = { due: item.task.dueDate ?? null, dueTime: item.task.dueTime ?? null };
      // Into the hours gives it a time; into the whole-day row takes the time off.
      const next = { due: t.day, dueTime: t.minutes === undefined ? null : toHHMM(t.minutes) };
      const show = (c: { due: string | null; dueTime: string | null }) =>
        qc.setQueryData<CalendarData>(
          qk.calendar,
          (old) =>
            old && {
              ...old,
              tasks: old.tasks.map((x) => (x.id === item.task.id ? { ...x, due: c.due, dueTime: c.dueTime } : x)),
            },
        );
      const save = (c: { due: string | null; dueTime: string | null }) => {
        show(c);
        return taskService.update(item.task.id, c).then(
          () => {
            qc.invalidateQueries({ queryKey: qk.calendar });
            qc.invalidateQueries({ queryKey: qk.project(item.projectId) });
          },
          (err: Error) => {
            toast.error(err.message);
            qc.invalidateQueries({ queryKey: qk.calendar });
          },
        );
      };
      void save(next);
      toast.success(
        `${item.task.key} is now due ${format(day, "EEE, MMM d")}${t.minutes !== undefined ? ` at ${timeLabel(t.minutes)}` : ""}`,
        { action: { label: "Undo", onClick: () => void save(prev) } },
      );
      return;
    }
    if (item.kind !== "event") return;
    const e = item.event;
    const prev = { date: e.date, start: e.start, end: e.end };
    const dur = item.endMin - item.startMin;
    const start = t.minutes ?? item.startMin;
    // Moving one repeat moves the series by the same number of days.
    const date = e.repeat
      ? dayKey(
          addDays(parseISO(e.date), differenceInCalendarDays(day, item.date)),
        )
      : t.day;
    useEvents.getState().updateEvent(e.id, {
      date,
      start: toHHMM(start),
      end: toHHMM(Math.min(24 * 60 - 1, start + dur)),
    });
    toast.success(
      `Moved “${e.title}” to ${format(day, "EEE, MMM d")}${t.minutes !== undefined ? ` at ${timeLabel(start)}` : ""}`,
      {
        action: {
          label: "Undo",
          onClick: () => useEvents.getState().updateEvent(e.id, prev),
        },
      },
    );
  };

  // A new length from dragging the bottom edge.
  const resize = (item: TimedItem, minutes: number) => {
    if (item.kind === "task") {
      const prev = item.task.duration ?? null;
      const set = (d: number | null) => {
        qc.setQueryData<CalendarData>(
          qk.calendar,
          (old) => old && { ...old, tasks: old.tasks.map((x) => (x.id === item.task.id ? { ...x, duration: d } : x)) },
        );
        return taskService.update(item.task.id, { duration: d }).then(
          () => qc.invalidateQueries({ queryKey: qk.calendar }),
          (err: Error) => {
            toast.error(err.message);
            qc.invalidateQueries({ queryKey: qk.calendar });
          },
        );
      };
      void set(minutes);
      toast.success(`${item.task.key} now takes ${minutes >= 60 ? `${+(minutes / 60).toFixed(2)} h` : `${minutes} min`}`, {
        action: { label: "Undo", onClick: () => void set(prev) },
      });
      return;
    }
    if (item.kind !== "event") return;
    const prev = { end: item.event.end };
    useEvents.getState().updateEvent(item.event.id, { end: toHHMM(Math.min(24 * 60 - 1, item.startMin + minutes)) });
    toast.success(`“${item.event.title}” now ends at ${timeLabel(item.startMin + minutes)}`, {
      action: { label: "Undo", onClick: () => useEvents.getState().updateEvent(item.event.id, prev) },
    });
  };

  const edit = (i: EventItem) => {
    setSel(null);
    const e = i.event;
    setDraft({ ...e });
  };

  // Keyboard: T today, ← → move, M W D A switch view, N new event.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || draft || sel || filtersOpen)
        return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;
      if (document.querySelector("[role=dialog],[role=menu]")) return;
      const k = e.key.toLowerCase();
      if (k === "arrowleft") go(-1);
      else if (k === "arrowright") go(1);
      else if (k === "t") goToday();
      else if (k === "n") create(cursor, undefined, true);
      else {
        const v = VIEWS.find((x) => x.key.toLowerCase() === k);
        if (!v) return;
        ui.setView(v.value);
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const label = rangeLabel(view, cursor, ui.weekends);
  const meetings = inRange.filter((i) => i.kind === "event").length;
  const tasks = inRange.filter((i) => i.kind === "task").length;
  const runs = inRange.filter((i) => i.kind === "run").length;
  const activeFilters =
    Object.keys(ui.hidden).length +
    (ui.onlyMine ? 1 : 0) +
    (ui.query ? 1 : 0) +
    [ui.showTasks, ui.showMeetings, ui.showRuns].filter((v) => !v).length;
  const anchorRef = useMemo(
    () => ({ current: shownSel?.anchor ?? null }),
    [shownSel],
  );

  const panel = (
    <SidePanel
      cursor={cursor}
      view={view}
      items={all}
      visible={items}
      onPick={
        view === "month" ? pickDay : (d) => ui.setCursor(d, d > cursor ? 1 : -1)
      }
    />
  );

  return (
    <>
      <PageBar crumbs={[{ label: "Calendar" }]} />
      <h1 className="sr-only">Calendar</h1>
      <DragLayer />

      <div className="flex min-h-0 md:h-[calc(100svh-48px)]">
        {/* Desktop filter panel */}
        <motion.aside
          initial={false}
          animate={{ width: ui.panel ? 272 : 0, opacity: ui.panel ? 1 : 0 }}
          transition={springSoft}
          aria-label="Calendar filters"
          className="hidden shrink-0 overflow-hidden lg:block"
          inert={!ui.panel}
        >
          <div className="h-full w-[272px] overflow-y-auto overscroll-contain pb-10 pl-5 pr-3 pt-3">
            {panel}
          </div>
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col px-4 sm:px-6 lg:pl-4">
          {/* Toolbar */}
          <div className="flex flex-col gap-2 pb-3 pt-3 sm:flex-row sm:items-center sm:gap-3 md:pt-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label={ui.panel ? "Hide filters" : "Show filters"}
                aria-pressed={ui.panel}
                onClick={() => ui.set({ panel: !ui.panel })}
                className="hidden text-muted lg:inline-flex"
              >
                <SidebarSimple size={16} />
              </Button>
              <div className="min-w-0 flex-1">
                <motion.h2
                  key={label}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={springSoft}
                  className={cn(type.detail, "truncate tabular-nums")}
                >
                  {label}
                </motion.h2>
                <p className="truncate text-[12px] text-faint">
                  {inRange.length === 0
                    ? "Nothing scheduled"
                    : [
                        tasks && plural(tasks, "task"),
                        meetings && plural(meetings, "meeting"),
                        runs && plural(runs, "agent run"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                  {hiddenByFilters > 0 && (
                    <>
                      {" · "}
                      <button
                        type="button"
                        onClick={() => {
                          ui.showAllProjects();
                          ui.set({
                            onlyMine: false,
                            query: "",
                            showTasks: true,
                            showMeetings: true,
                            showRuns: true,
                          });
                        }}
                        className="text-muted underline-offset-2 hover:text-ink hover:underline"
                      >
                        {hiddenByFilters} hidden by filters
                      </button>
                    </>
                  )}
                </p>
              </div>
              <Button
                variant="soft"
                size="sm"
                onClick={goToday}
                title="Today (T)"
              >
                Today
              </Button>
              <span className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Previous"
                  title="Previous (←)"
                  onClick={() => go(-1)}
                  className="size-7"
                >
                  <CaretLeft size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Next"
                  title="Next (→)"
                  onClick={() => go(1)}
                  className="size-7"
                >
                  <CaretRight size={14} />
                </Button>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <ViewSwitch value={view} onChange={ui.setView} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFiltersOpen(true)}
                className="relative lg:hidden"
                aria-label="Filters"
              >
                <Funnel size={14} />
                <span className="hidden sm:inline">Filters</span>
                {activeFilters > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-soft px-1 text-[10px] font-semibold tabular-nums text-accent-ink">
                    {activeFilters}
                  </span>
                )}
              </Button>
              <Button
                variant="accent"
                size="sm"
                onClick={() => create(cursor, undefined, true)}
                title="New event (N)"
                aria-label="New event"
              >
                <Plus size={13} />
                <span className="hidden sm:inline">New event</span>
              </Button>
            </div>
          </div>

          {/* Views. Enter-only animation: an exit here can stall when the phone default flips the view during hydration. */}
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {view === "month" && (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-4">
                <MonthGrid
                  month={cursor}
                  dir={ui.dir}
                  items={items}
                  onOpen={open}
                  onCreate={(d) => create(d)}
                  onPickDay={openDay}
                  onPickWeek={openWeek}
                  onDrop={drop}
                  weekNumbers={ui.weekNumbers && !phone}
                  fill={!phone}
                />
              </div>
            )}
            {(view === "week" || view === "day") && (
              <div className="flex min-h-0 flex-1 gap-8 pb-2 max-md:h-[calc(100svh-178px)]">
                <TimeGrid
                  days={days}
                  items={items}
                  onOpen={open}
                  onCreate={create}
                  onPickDay={view === "week" ? openDay : undefined}
                  onDrop={drop}
                  onResize={resize}
                  rangeKey={rangeKey}
                  dir={ui.dir}
                />
                {view === "day" && (
                  <DayRail
                    day={cursor}
                    items={inRange}
                    onOpen={open}
                    className="hidden w-[248px] shrink-0 xl:flex"
                  />
                )}
              </div>
            )}
            {view === "agenda" && (
              <div className="min-h-0 flex-1 pb-20 md:overflow-y-auto md:overscroll-contain">
                <Agenda
                  from={cursor}
                  items={items}
                  onOpen={open}
                  onCreate={(d) => create(d)}
                  rangeKey={rangeKey}
                  dir={ui.dir}
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Event / run details: a popover beside the item on desktop, a sheet on phones. */}
      {!phone && (
        <Popover open={!!sel} onOpenChange={(v) => !v && setSel(null)}>
          <PopoverAnchor
            virtualRef={anchorRef as React.RefObject<HTMLElement>}
          />
          <PopoverContent
            side="right"
            align="start"
            sideOffset={8}
            collisionPadding={16}
            className="w-[320px] p-0"
          >
            {shownSel && (
              <EventDetails
                item={shownSel.item}
                onEdit={edit}
                onClose={() => setSel(null)}
              />
            )}
          </PopoverContent>
        </Popover>
      )}
      {phone && (
        <Modal
          open={!!sel}
          onOpenChange={(v) => !v && setSel(null)}
          title={shownSel?.item.title ?? "Event"}
          hideTitle
        >
          {shownSel && (
            <EventDetails
              item={shownSel.item}
              onEdit={edit}
              onClose={() => setSel(null)}
              inSheet
            />
          )}
        </Modal>
      )}

      <EventEditor draft={draft} onClose={() => setDraft(null)} />

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} title="Filters">
        <div className="px-4 pb-8 pt-4">{panel}</div>
      </Sheet>
    </>
  );
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function ViewSwitch({
  value,
  onChange,
}: {
  value: CalView;
  onChange: (v: CalView) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Calendar view"
      className="flex flex-1 rounded-[8px] bg-hover-soft p-0.5 sm:flex-none"
    >
      {VIEWS.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            title={`${o.label} (${o.key})`}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative h-7 flex-1 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors sm:flex-none",
              on ? "text-ink" : "text-muted hover:text-ink-2",
            )}
          >
            {on && (
              <motion.span
                layoutId="calendar-view-pill"
                transition={springSoft}
                className="absolute inset-0 rounded-[6px] bg-bg"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
