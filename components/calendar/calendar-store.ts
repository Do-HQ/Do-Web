"use client";

import { create } from "zustand";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { isExternal, isMine, type CalItem } from "@/lib/calendar-data";

export type CalView = "month" | "week" | "day" | "agenda";
export const WEEK = { weekStartsOn: 1 } as const;
export const AGENDA_DAYS = 14;
/** Key for items with no project. */
export const NO_PROJECT = "__workspace";

type CalendarUi = {
  /** null until the user picks one; phones then default to agenda. */
  view: CalView | null;
  /** null means "today" (resolved at render, so a long-lived server never pins an old date). */
  cursor: Date | null;
  dir: number;
  hidden: Record<string, true>;
  showTasks: boolean;
  showMeetings: boolean;
  showRuns: boolean;
  /** Your own Google or Outlook calendar's events. */
  showMyCalendar: boolean;
  onlyMine: boolean;
  weekends: boolean;
  weekNumbers: boolean;
  panel: boolean;
  query: string;
  setView: (v: CalView) => void;
  setCursor: (d: Date | null, dir?: number) => void;
  toggleProject: (id: string) => void;
  soloProject: (id: string, all: string[]) => void;
  showAllProjects: () => void;
  set: (patch: Partial<Pick<CalendarUi, "showTasks" | "showMeetings" | "showRuns" | "showMyCalendar" | "onlyMine" | "weekends" | "weekNumbers" | "panel" | "query">>) => void;
};

export const useCalendarUi = create<CalendarUi>()((set) => ({
  view: null,
  cursor: null,
  dir: 0,
  hidden: {},
  showTasks: true,
  showMeetings: true,
  showRuns: true,
  showMyCalendar: true,
  onlyMine: false,
  weekends: true,
  weekNumbers: false,
  panel: true,
  query: "",
  setView: (view) => set({ view, dir: 0 }),
  setCursor: (cursor, dir = 0) => set({ cursor, dir }),
  toggleProject: (id) =>
    set((s) => {
      const hidden = { ...s.hidden };
      if (hidden[id]) delete hidden[id];
      else hidden[id] = true;
      return { hidden };
    }),
  soloProject: (id, all) => set({ hidden: Object.fromEntries(all.filter((x) => x !== id).map((x) => [x, true as const])) }),
  showAllProjects: () => set({ hidden: {} }),
  set: (patch) => set(patch),
}));

/** Applies every panel filter. */
export function filterItems(items: CalItem[], f: Pick<CalendarUi, "hidden" | "showTasks" | "showMeetings" | "showRuns" | "showMyCalendar" | "onlyMine" | "query">) {
  const q = f.query.trim().toLowerCase();
  return items.filter((i) => {
    if (isExternal(i)) return f.showMyCalendar && (!q || i.title.toLowerCase().includes(q));
    if (f.hidden[i.projectId ?? NO_PROJECT]) return false;
    if (i.kind === "task" && !f.showTasks) return false;
    if (i.kind === "event" && !f.showMeetings) return false;
    if (i.kind === "run" && !f.showRuns) return false;
    if (f.onlyMine && i.kind !== "run" && !isMine(i)) return false;
    if (q && !i.title.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Visible range for a view around a cursor date. */
export function rangeOf(view: CalView, cursor: Date, weekends = true) {
  const c = startOfDay(cursor);
  if (view === "month") return { start: startOfWeek(startOfMonth(c), WEEK), end: endOfWeek(endOfMonth(c), WEEK) };
  if (view === "week") {
    const start = startOfWeek(c, WEEK);
    return { start, end: addDays(start, weekends ? 6 : 4) };
  }
  if (view === "day") return { start: c, end: c };
  return { start: c, end: addDays(c, AGENDA_DAYS - 1) };
}

export function daysOf(view: CalView, cursor: Date, weekends = true) {
  const { start, end } = rangeOf(view, cursor, weekends);
  return eachDayOfInterval({ start, end });
}

export function step(view: CalView, cursor: Date, n: number) {
  if (view === "month") return addMonths(startOfMonth(cursor), n);
  if (view === "week") return addWeeks(cursor, n);
  if (view === "day") return addDays(cursor, n);
  return addDays(cursor, n * AGENDA_DAYS);
}

export function rangeLabel(view: CalView, cursor: Date, weekends = true) {
  if (view === "month") return format(cursor, "MMMM yyyy");
  if (view === "day") return format(cursor, "EEEE, MMMM d");
  const { start, end } = rangeOf(view, cursor, weekends);
  if (isSameMonth(start, end)) return `${format(start, "MMMM d")} – ${format(end, "d")}`;
  if (isSameYear(start, end)) return `${format(start, "MMM d")} – ${format(end, "MMM d")}`;
  return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
}
