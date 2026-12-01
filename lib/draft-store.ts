"use client";

import { create } from "zustand";
import type { ApiDraft } from "@/lib/api/types";
import type { Priority } from "@/components/ui/status";
import { addDays, differenceInCalendarDays, format, isWeekend, parseISO } from "date-fns";

/**
 * A new project before it exists: the goal, an optional date, and the plan
 * the planner drafted for it. People change the plan here freely; nothing is
 * saved until they create the project.
 */

export type DraftTask = {
  id: string;
  title: string;
  /** The agent suggested for it ("" if the planner gave it to a person). */
  agentId: string;
  owner: "agent" | "person";
  /** 0 (none) to 4 (urgent), as the planner judged it; people can change it. */
  priority: Priority;
  /** YYYY-MM-DD, laid out from the project's dates; "" for none. */
  due: string;
  /** YYYY-MM-DD, when work on it begins; "" for none. On or before due. */
  start: string;
};
export type DraftStage = { name: string; tasks: DraftTask[] };
export type Plan = {
  goal: string;
  name: string;
  summary: string;
  model: string;
  stages: DraftStage[];
  /** YYYY-MM-DD: the span the tasks fill. due is the person's deadline, else the planner's suggestion. */
  start: string;
  due: string;
  /** The planner's own best finish date, and why (or a warning that the deadline is tight). */
  suggestedDue: string;
  dateNote: string;
  /** Working days the tasks add up to. */
  workdays: number;
};

type DraftState = {
  goal: string;
  /** As shown, e.g. "Dec 18" ("" for none). */
  due: string;
  plan: Plan | null;
  setGoal: (g: string) => void;
  setDue: (due: string) => void;
  setPlan: (goal: string, d: ApiDraft) => void;
  setName: (name: string) => void;
  /** Hand a task between an agent and you. `fallbackAgentId` is used when it had no suggested agent. */
  swapOwner: (taskId: string, fallbackAgentId: string) => void;
  addTask: (title: string, agentId: string) => void;
  removeTask: (taskId: string) => void;
  setTask: (taskId: string, patch: Partial<Pick<DraftTask, "priority" | "due" | "start">>) => void;
  /** Move the plan's end date: every task's dates stretch or shrink to fit, on weekdays. */
  moveEnd: (dueISO: string) => void;
  reset: () => void;
};

let seq = 0;
const id = () => `d${++seq}`;

/** A best guess at which agent fits a task someone typed in, by its words. */
export function guessAgentName(title: string) {
  const t = title.toLowerCase();
  if (/email|copy|write|blog|post|text|newsletter|announce/.test(t)) return "Writer";
  if (/test|qa|bug|check|review/.test(t)) return "QA";
  if (/research|scan|compare|find|survey|look into/.test(t)) return "Research";
  if (/design|mock|layout|logo|image|visual/.test(t)) return "Designer";
  if (/plan|schedule|agenda|timeline/.test(t)) return "Planner";
  return "Ops";
}

const mapTasks = (stages: DraftStage[], fn: (t: DraftTask) => DraftTask) => stages.map((s) => ({ ...s, tasks: s.tasks.map(fn) }));

export const useDraft = create<DraftState>()((set) => ({
  goal: "",
  due: "",
  plan: null,
  setGoal: (goal) => set({ goal }),
  setDue: (due) => set({ due }),
  setPlan: (goal, d) =>
    set({
      plan: {
        goal,
        name: d.name,
        summary: d.summary,
        model: d.model,
        stages: d.stages.map((s) => ({
          name: s.name,
          tasks: s.tasks.map((t) => ({
            id: id(),
            title: t.title,
            agentId: t.agentId,
            owner: t.agentId ? "agent" : "person",
            priority: Math.min(4, Math.max(0, t.priority ?? 2)) as Priority,
            due: t.due ?? "",
            start: t.start ?? t.due ?? "",
          })),
        })),
        start: d.start ?? "",
        due: d.due ?? "",
        suggestedDue: d.suggestedDue ?? "",
        dateNote: d.dateNote ?? "",
        workdays: d.workdays ?? 0,
      },
    }),
  setName: (name) => set((s) => (s.plan ? { plan: { ...s.plan, name } } : {})),
  swapOwner: (taskId, fallbackAgentId) =>
    set((s) =>
      s.plan
        ? {
            plan: {
              ...s.plan,
              stages: mapTasks(s.plan.stages, (t) =>
                t.id !== taskId
                  ? t
                  : t.owner === "agent"
                    ? { ...t, owner: "person" }
                    : { ...t, owner: "agent", agentId: t.agentId || fallbackAgentId },
              ),
            },
          }
        : {},
    ),
  addTask: (title, agentId) =>
    set((s) => {
      if (!s.plan) return {};
      const stages = s.plan.stages.length ? s.plan.stages : [{ name: "Plan", tasks: [] }];
      const last = stages.length - 1;
      // A task added by hand lands at the end of the plan, due with the last task.
      const lastDue = stages.flatMap((st) => st.tasks).reduce((d, t) => (t.due > d ? t.due : d), "");
      const task: DraftTask = { id: id(), title, agentId, owner: agentId ? "agent" : "person", priority: 2, due: lastDue, start: lastDue };
      return {
        plan: { ...s.plan, stages: stages.map((st, i) => (i === last ? { ...st, tasks: [...st.tasks, task] } : st)) },
      };
    }),
  removeTask: (taskId) =>
    set((s) =>
      s.plan
        ? { plan: { ...s.plan, stages: s.plan.stages.map((st) => ({ ...st, tasks: st.tasks.filter((t) => t.id !== taskId) })).filter((st) => st.tasks.length) } }
        : {},
    ),
  setTask: (taskId, patch) => set((s) => (s.plan ? { plan: { ...s.plan, stages: mapTasks(s.plan.stages, (t) => (t.id === taskId ? { ...t, ...patch } : t)) } } : {})),
  moveEnd: (dueISO) =>
    set((s) => {
      const p = s.plan;
      if (!p?.start || !p.due) return {};
      const start = parseISO(p.start);
      const span = Math.max(1, differenceInCalendarDays(parseISO(p.due), start));
      const next = Math.max(0, differenceInCalendarDays(parseISO(dueISO), start));
      // Same share of the time as before; a date that lands on a weekend moves back to the Friday.
      const place = (iso: string) => {
        if (!iso) return iso;
        let d = addDays(start, Math.round((differenceInCalendarDays(parseISO(iso), start) * next) / span));
        while (isWeekend(d) && d > start) d = addDays(d, -1);
        return format(d, "yyyy-MM-dd");
      };
      const stages = mapTasks(p.stages, (t) => {
        const due = place(t.due);
        const start = place(t.start);
        return { ...t, due, start: start && due && start > due ? due : start };
      });
      return { plan: { ...p, stages, due: dueISO }, due: format(parseISO(dueISO), "MMM d") };
    }),
  reset: () => set({ goal: "", due: "", plan: null }),
}));

/** "Dec 18" → "2026-12-18". A date earlier than today means next year's. */
export function dueToISO(due: string): string | undefined {
  if (!due) return undefined;
  const now = new Date();
  const d = new Date(`${due} ${now.getFullYear()}`);
  if (Number.isNaN(d.getTime())) return undefined;
  if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
