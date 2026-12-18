"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { addDays, addWeeks, format, isSameDay, parseISO, startOfDay, startOfWeek } from "date-fns";
import { useProjectColors } from "@/lib/project-colors";
import { getQueryClient, qk } from "@/lib/query-client";
import { toTask, type ApiTask } from "@/lib/api/types";
import { calendarService, projectService, type MyCalEvent, type UiProject } from "@/services";
import { statusOf, type StatusDef } from "@/components/ui/status";
import { useMe } from "@/hooks/api/use-workspace";
import type { Task } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

/** A meeting or event, saved in the workspace. Dates are "yyyy-MM-dd", times "HH:mm" (24h). */
export type CalEvent = {
  id: string;
  createdBy?: string | null;
  title: string;
  date: string;
  start: string;
  end: string;
  projectId?: string;
  location?: string;
  guests: string[];
  repeat?: "weekly";
  /** An event from your own Google or Outlook calendar: shown to you only, read-only here. */
  external?: { source: "google" | "outlook"; link?: string; meet?: string; allDay?: boolean };
};

/** One scheduled run of an Agent block, worked out on the server from its schedule. */
export type AgentRun = {
  id: string;
  blockId: string;
  agentId: string;
  agent: string;
  title: string;
  /** When it runs, in words ("Every Monday at 09:00"). */
  cadence: string;
  minutes: number;
  projectId?: string;
};

/** `mine`: your task, or an event you made or are a guest of. */
type Base = { id: string; date: Date; title: string; color: string; mine?: boolean };
export type TaskItem = Base & {
  kind: "task";
  projectId: string;
  task: Task & { dueDate?: string; startDate?: string; dueTime?: string; duration?: number };
  /** A day of a task that runs over several days: drawn as one bar across them. */
  seg?: "start" | "mid" | "end";
  /** Where the bar's title shows: its first day, and the first day of each week it crosses. */
  lead?: boolean;
  /** Owner and priority on the chip (the project calendar), instead of the project dot. */
  rich?: boolean;
  /** Its project status's icon, when the calendar knows the project's statuses. */
  statusIcon?: string;
  /** With a time on its due date, it sits in the day's hours like a meeting. */
  time?: string;
  end?: string;
  startMin?: number;
  endMin?: number;
};
/** A task with a time on its due date. */
export type TimedTask = TaskItem & { time: string; end: string; startMin: number; endMin: number };
export type EventItem = Base & {
  kind: "event";
  projectId?: string;
  /** Start time label, e.g. "10:00". */
  time: string;
  end: string;
  /** Minutes from midnight. */
  startMin: number;
  endMin: number;
  who: string;
  event: CalEvent;
};
export type RunItem = Base & {
  kind: "run";
  projectId?: string;
  time: string;
  end: string;
  startMin: number;
  endMin: number;
  agent: string;
  agentId: string;
  run: AgentRun;
};
export type CalItem = TaskItem | EventItem | RunItem;
export type TimedItem = EventItem | RunItem | TimedTask;

/* ------------------------------------------------------------------ */
/* Time helpers                                                        */
/* ------------------------------------------------------------------ */

export const toMinutes = (hhmm: string) => {
  const [h = "0", m = "0"] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
};
export const toHHMM = (min: number) => {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** "9:30", "14:00". */
export const timeLabel = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");
export const fromDayKey = (k: string) => parseISO(k);
export const isTimed = (i: CalItem): i is TimedItem =>
  i.kind === "task" ? i.startMin !== undefined : !(i.kind === "event" && i.event.external?.allDay);

/** How long a task with a time takes when no length was set. */
export const TASK_MINUTES = 60;

/** A task's place in the day's hours, when it has a time. */
export function taskTimes(t: { dueTime?: string; duration?: number }) {
  if (!t.dueTime) return {};
  const startMin = toMinutes(t.dueTime);
  const endMin = Math.min(24 * 60, startMin + (t.duration ?? TASK_MINUTES));
  return { time: timeLabel(startMin), end: timeLabel(endMin), startMin, endMin };
}
/** An event from your own Google or Outlook calendar. */
export const isExternal = (i: CalItem) => i.kind === "event" && !!i.event.external;

/** Yours: your tasks, and events you made or are a guest of ("Only mine" in the side panel). */
export function isMine(i: CalItem) {
  return !!i.mine;
}

/* ------------------------------------------------------------------ */
/* Data from the API                                                   */
/* ------------------------------------------------------------------ */

type ApiRun = { id: string; blockId: string; projectId: string; agentId: string; agent: string; title: string; at: string; cadence: string };
export type CalendarData = { events: CalEvent[]; tasks: ApiTask[]; runs: ApiRun[] };

// One window around today covers every view; moving far outside it is rare.
function windowRange() {
  const wk = startOfWeek(new Date(), { weekStartsOn: 1 });
  return { from: dayKey(addWeeks(wk, -12)), to: dayKey(addWeeks(wk, 30)) };
}

const RUN_MINUTES = 30;

export function runCadence(r: AgentRun) {
  return r.cadence;
}

function eventItem(e: CalEvent, date: Date, id: string, color: string, mine: boolean): EventItem {
  const startMin = toMinutes(e.start);
  const endMin = Math.max(startMin + 15, toMinutes(e.end));
  return {
    kind: "event",
    id,
    date,
    title: e.title || "Untitled event",
    projectId: e.projectId ?? undefined,
    color,
    mine,
    time: timeLabel(startMin),
    end: timeLabel(endMin),
    startMin,
    endMin,
    who: e.guests.join(", "),
    event: e,
  };
}

const GRAY = "#8C8C8C";

function build(d: CalendarData, colors: Record<string, string>, me: { id: string; name: string } | undefined, to: string, statuses: Record<string, StatusDef[]>): CalItem[] {
  const color = (id?: string | null) => (id && colors[id]) || GRAY;
  const items: CalItem[] = [];

  for (const raw of d.tasks) {
    const t = toTask(raw);
    if (!t.dueDate) continue;
    const mine = !!me && t.owner.kind === "person" && t.owner.id === me.id;
    const own = statuses[t.projectId];
    items.push({ kind: "task", id: `${t.projectId}:${t.id}`, date: parseISO(t.dueDate), title: t.title, projectId: t.projectId, color: color(t.projectId), mine, task: t, statusIcon: own && statusOf(t, own).icon, ...taskTimes(t) });
  }

  const end = parseISO(to);
  const from = addWeeks(end, -42);
  for (const e of d.events) {
    const first = me?.name.split(" ")[0];
    const mine = !!me && (e.createdBy === me.id || e.guests.some((g) => g === me.name || (!!first && g.split(" ")[0] === first)));
    const start = startOfDay(parseISO(e.date));
    if (e.repeat !== "weekly") {
      items.push(eventItem(e, start, e.id, color(e.projectId), mine));
      continue;
    }
    for (let day = start; day <= end; day = addDays(day, 7)) {
      if (day >= from) items.push(eventItem(e, day, `${e.id}@${dayKey(day)}`, color(e.projectId), mine));
    }
  }

  for (const r of d.runs) {
    const at = new Date(r.at);
    const startMin = at.getHours() * 60 + at.getMinutes();
    const run: AgentRun = { id: r.id, blockId: r.blockId, agentId: r.agentId, agent: r.agent, title: r.title, cadence: r.cadence, minutes: RUN_MINUTES, projectId: r.projectId };
    items.push({
      kind: "run",
      id: r.id,
      date: startOfDay(at),
      title: r.title,
      projectId: r.projectId,
      color: color(r.projectId),
      time: timeLabel(startMin),
      end: timeLabel(startMin + RUN_MINUTES),
      startMin,
      endMin: startMin + RUN_MINUTES,
      agent: r.agent,
      agentId: r.agentId,
      run,
    });
  }

  return items.sort((a, b) => a.date.getTime() - b.date.getTime() || order(a) - order(b));
}

const order = (i: CalItem) => (i.kind === "task" ? -1 : i.startMin);
const EMPTY: CalItem[] = [];

/** Your own calendar's events: a calm blue-gray, so they read as yours and not the team's. */
const MINE = "#7C8BA1";

/** Your Google or Outlook events as calendar items: one per day they cover. */
function externalItems(events: MyCalEvent[]): CalItem[] {
  const items: CalItem[] = [];
  for (const x of events) {
    const external = { source: x.source, link: x.link, meet: x.meet, allDay: x.allDay };
    const base: CalEvent = { id: `ext:${x.source}:${x.id}`, title: x.title || "Busy", date: "", start: "00:00", end: "23:59", location: x.location || x.meet, guests: [], external };
    if (x.allDay && x.date) {
      const last = addDays(parseISO(x.endDate || x.date), -1);
      for (let d = parseISO(x.date), i = 0; d <= last && i < 31; d = addDays(d, 1), i++) {
        const e = { ...base, date: dayKey(d) };
        items.push({ ...eventItem(e, d, `${base.id}@${dayKey(d)}`, MINE, true), time: "All day", end: "" });
      }
      continue;
    }
    const start = new Date(x.start);
    const end = new Date(x.end);
    const day = startOfDay(start);
    const startMin = start.getHours() * 60 + start.getMinutes();
    // An event past midnight is drawn to the end of its first day.
    const endMin = isSameDay(start, end) ? end.getHours() * 60 + end.getMinutes() : 24 * 60 - 1;
    const e: CalEvent = { ...base, date: dayKey(day), start: toHHMM(startMin), end: toHHMM(endMin) };
    items.push(eventItem(e, day, base.id, MINE, true));
  }
  return items;
}

// Your own calendar is read for a shorter window than the team's (it comes live from Google or Outlook).
function myWindow() {
  const wk = startOfWeek(new Date(), { weekStartsOn: 1 });
  return { from: dayKey(addWeeks(wk, -4)), to: dayKey(addWeeks(wk, 12)) };
}

/** Your connected calendars, and whether any are connected. */
export function useMyCalendar() {
  const range = useMemo(() => myWindow(), []);
  return useQuery({
    queryKey: qk.myCalendar,
    queryFn: () => calendarService.mine(range.from, range.to),
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    retry: false,
  });
}

/** Every dated task, event and scheduled agent run in the workspace, kept live, plus your own calendar's events. */
export function useCalendarItems(): CalItem[] {
  const range = useMemo(() => windowRange(), []);
  const { data } = useQuery({ queryKey: qk.calendar, queryFn: () => calendarService.get(range.from, range.to) });
  const mine = useMyCalendar().data;
  const colors = useProjectColors((s) => s.colors);
  const me = useMe().data?.user;
  // Each project's statuses, so a task shows its own status's icon.
  const projects = useQuery({ queryKey: qk.projects, queryFn: projectService.list }).data;
  const statuses = useMemo(() => Object.fromEntries((projects ?? []).map((p) => [p.id, p.statuses ?? []])), [projects]);
  return useMemo(() => {
    if (!data) return EMPTY;
    const items = build(data, colors, me && { id: me.id, name: me.name }, range.to, statuses);
    if (!mine?.events.length) return items;
    return [...items, ...externalItems(mine.events)].sort((a, b) => a.date.getTime() - b.date.getTime() || order(a) - order(b));
  }, [data, mine, colors, me, range.to, statuses]);
}

/** The workspace's projects as last loaded (for names outside React hooks). */
export function projectsNow(): UiProject[] {
  return getQueryClient().getQueryData<UiProject[]>(qk.projects) ?? [];
}

/* ------------------------------------------------------------------ */
/* Writes: shown at once, saved through the API, undone on failure     */
/* ------------------------------------------------------------------ */

const cache = () => getQueryClient();

function patchEvents(fn: (events: CalEvent[]) => CalEvent[]) {
  cache().setQueryData<CalendarData>(qk.calendar, (old) => old && { ...old, events: fn(old.events) });
}

function refresh() {
  cache().invalidateQueries({ queryKey: qk.calendar });
}

function failed(err: unknown) {
  toast.error(err instanceof Error ? err.message : "Couldn't save that change. Try again.");
  refresh();
}

const actions = {
  addEvent(e: Omit<CalEvent, "id">) {
    const temp = `temp-${Date.now()}`;
    patchEvents((evs) => [...evs, { ...e, id: temp }]);
    calendarService.createEvent(e).then(refresh, failed);
    return temp;
  },
  updateEvent(id: string, patch: Partial<Omit<CalEvent, "id">>) {
    const cur = cache().getQueryData<CalendarData>(qk.calendar)?.events.find((x) => x.id === id);
    if (!cur) return;
    const next = { ...cur, ...patch };
    patchEvents((evs) => evs.map((x) => (x.id === id ? next : x)));
    calendarService.updateEvent(id, next).then(refresh, failed);
  },
  removeEvent(id: string): CalEvent | undefined {
    const cur = cache().getQueryData<CalendarData>(qk.calendar)?.events.find((x) => x.id === id);
    patchEvents((evs) => evs.filter((x) => x.id !== id));
    calendarService.deleteEvent(id).then(refresh, failed);
    return cur;
  },
  /** Undo a delete: the event comes back (as a new event with the same details). */
  restoreEvent(e: CalEvent) {
    const { id: _old, ...rest } = e;
    void _old;
    actions.addEvent(rest);
  },
};

/** Calendar event actions. Kept as `useEvents.getState()` so call sites read like the store they replaced. */
export const useEvents = { getState: () => actions };
