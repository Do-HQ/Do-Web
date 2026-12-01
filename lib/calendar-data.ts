"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { addDays, addWeeks, format, parseISO, startOfDay, startOfWeek } from "date-fns";
import { useProjectColors } from "@/lib/project-colors";
import { getQueryClient, qk } from "@/lib/query-client";
import { toTask, type ApiTask } from "@/lib/api/types";
import { calendarService, type UiProject } from "@/services";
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
  task: Task & { dueDate?: string; startDate?: string };
  /** A day of a task that runs over several days: drawn as one bar across them. */
  seg?: "start" | "mid" | "end";
  /** Where the bar's title shows: its first day, and the first day of each week it crosses. */
  lead?: boolean;
  /** Owner and priority on the chip (the project calendar), instead of the project dot. */
  rich?: boolean;
};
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
export type TimedItem = EventItem | RunItem;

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
export const isTimed = (i: CalItem): i is TimedItem => i.kind !== "task";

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

function build(d: CalendarData, colors: Record<string, string>, me: { id: string; name: string } | undefined, to: string): CalItem[] {
  const color = (id?: string | null) => (id && colors[id]) || GRAY;
  const items: CalItem[] = [];

  for (const raw of d.tasks) {
    const t: Task & { dueDate?: string } = toTask(raw);
    if (!t.dueDate) continue;
    const mine = !!me && t.owner.kind === "person" && t.owner.id === me.id;
    items.push({ kind: "task", id: `${t.projectId}:${t.id}`, date: parseISO(t.dueDate), title: t.title, projectId: t.projectId, color: color(t.projectId), mine, task: t });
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

/** Every dated task, event and scheduled agent run in the workspace, kept live. */
export function useCalendarItems(): CalItem[] {
  const range = useMemo(() => windowRange(), []);
  const { data } = useQuery({ queryKey: qk.calendar, queryFn: () => calendarService.get(range.from, range.to) });
  const colors = useProjectColors((s) => s.colors);
  const me = useMe().data?.user;
  return useMemo(() => (data ? build(data, colors, me && { id: me.id, name: me.name }, range.to) : EMPTY), [data, colors, me, range.to]);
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
