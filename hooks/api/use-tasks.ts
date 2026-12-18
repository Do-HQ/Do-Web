"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { taskService, decisionService, type TaskChange, type UiTask } from "@/services";
import { qk } from "@/lib/query-client";
import { guessAgent, useProject } from "@/lib/project-store";
import type { Owner } from "@/lib/types";
import type { PickChoice } from "@/components/ui/people-picker";
import { NEXT_STATUS, type Priority, type StatusDef, type TaskStatus } from "@/components/ui/status";
import { formatDue } from "@/components/ui/calendar";
import { useProjectData } from "./use-projects";
import { useAgents, useMe, useMembers } from "./use-workspace";
import { useDecisions } from "./use-decisions";

const NO_TASKS: UiTask[] = [];
const UNASSIGNED: Owner = { kind: "person", id: "", name: "Unassigned" };

/** The same person or agent. */
export const same = (a: Owner, b: Owner) => a.kind !== "pending" && b.kind !== "pending" && a.kind === b.kind && a.id === b.id && !!a.id;

type ProjectCache = Awaited<ReturnType<typeof import("@/services").projectService.get>>;

/** The current project's tasks (the project comes from the page's store context). */
export function useProjectTasks(): UiTask[] {
  const projectId = useProject((s) => s.projectId);
  return useProjectData(projectId).data?.tasks ?? NO_TASKS;
}

export function useProjectTask(id: string | null): UiTask | undefined {
  const tasks = useProjectTasks();
  return id ? tasks.find((t) => t.id === id) : undefined;
}

/**
 * Everything you can do to a task. Each change shows on screen at once
 * (optimistic), is saved through the service, and is rolled back with a
 * message if the save fails.
 */
type Dates = { start?: Date; due?: Date };

/** A local date as YYYY-MM-DD. */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function useTaskActions() {
  const projectId = useProject((s) => s.projectId);
  const autoAssign = useProject((s) => s.autoAssign);
  const qc = useQueryClient();
  const key = qk.project(projectId);
  const agents = useAgents().data;
  const me = useMe().data;
  const members = useMembers().data;
  const decisions = useDecisions().data;

  const patchCache = (id: string, fn: (t: UiTask) => UiTask) =>
    qc.setQueryData<ProjectCache>(key, (old) => old && { ...old, tasks: old.tasks.map((t) => (t.id === id ? fn(t) : t)) });

  const update = useMutation({
    mutationFn: ({ id, change }: { id: string; change: TaskChange; optimistic: Partial<UiTask> }) => taskService.update(id, change),
    onMutate: async ({ id, optimistic }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ProjectCache>(key);
      patchCache(id, (t) => ({ ...t, ...optimistic }));
      return { prev };
    },
    onError: (err, _v, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      toast.error(err.message);
    },
    onSuccess: (task) => {
      patchCache(task.id, () => task);
      qc.invalidateQueries({ queryKey: qk.task(task.id) });
      qc.invalidateQueries({ queryKey: qk.calendar });
    },
  });

  const create = useMutation({
    mutationFn: ({ title, agentId }: { title: string; agentId?: string; status?: StatusDef; dates?: Dates; tempId: string; mine?: Owner }) =>
      taskService.create(projectId, title, agentId),
    onMutate: async ({ title, tempId, status, agentId, dates, mine }) => {
      await qc.cancelQueries({ queryKey: key });
      const agent = agents?.find((a) => a.id === agentId);
      const temp: UiTask = {
        id: tempId,
        key: "…",
        projectId,
        title,
        status: status?.kind ?? "todo",
        statusId: status && status.id !== status.kind ? status.id : undefined,
        priority: 0,
        owner: agent ? { kind: "agent", id: agent.id, name: agent.name } : (mine ?? { kind: "person", id: "", name: "Unassigned" }),
        ...(dates?.due ? { due: formatDue(dates.due), dueDate: iso(dates.due) } : {}),
        ...(dates?.start ? { startDate: iso(dates.start) } : {}),
      };
      qc.setQueryData<ProjectCache>(key, (old) => old && { ...old, tasks: [...old.tasks, temp] });
    },
    onError: (err, { tempId }) => {
      qc.setQueryData<ProjectCache>(key, (old) => old && { ...old, tasks: old.tasks.filter((t) => t.id !== tempId) });
      toast.error(err.message);
    },
    onSuccess: (task, { tempId, status, dates, mine }) => {
      qc.setQueryData<ProjectCache>(key, (old) => {
        if (!old) return old;
        // The live update may already have added it.
        const rest = old.tasks.filter((t) => t.id !== tempId && t.id !== task.id);
        return { ...old, tasks: [...rest, task] };
      });
      // Status and dates aren't part of creating a task; they follow in one update.
      const change: TaskChange = {};
      if (status && status.id !== "todo") {
        change.status = status.kind;
        change.statusId = status.id;
      }
      if (dates?.due) change.due = dates.due;
      if (dates?.start) change.start = dates.start;
      // "Assign to me": creating a task doesn't take an owner, so it follows here too.
      if (mine && mine.kind === "person" && task.owner.kind === "person" && !task.owner.id) change.owner = { kind: "person", id: mine.id };
      if (Object.keys(change).length) {
        update.mutate({
          id: task.id,
          change,
          optimistic: { ...(change.owner && mine ? { owner: mine } : {}), status: change.status ?? task.status, statusId: status && status.id !== status.kind ? status.id : undefined, ...(dates?.due ? { due: formatDue(dates.due), dueDate: iso(dates.due) } : {}), ...(dates?.start ? { startDate: iso(dates.start) } : {}) },
        });
      }
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => taskService.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ProjectCache>(key);
      qc.setQueryData<ProjectCache>(key, (old) => old && { ...old, tasks: old.tasks.filter((t) => t.id !== id) });
      return { prev };
    },
    onError: (err, _id, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      toast.error(err.message);
    },
  });

  const run = useMutation({
    mutationFn: (id: string) => taskService.run(id),
    onSuccess: (r, id) => {
      toast.info(r.status === "queued" ? "Agent started" : "The agent is already on it");
      qc.invalidateQueries({ queryKey: qk.task(id) });
    },
    onError: (err) => toast.error(err.message),
  });

  const resolve = useMutation({
    mutationFn: ({ decisionId, answer, note }: { decisionId: string; answer: "approved" | "changes" | "declined"; note?: string }) =>
      decisionService.resolve(decisionId, answer, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.decisions });
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (err) => toast.error(err.message),
  });

  const tasks = qc.getQueryData<ProjectCache>(key)?.tasks ?? NO_TASKS;
  const openDecisionFor = (taskId: string) => decisions?.decisions.find((d) => d.taskId === taskId && !decisions.resolved[d.id]);

  const agentId = (name: string) => agents?.find((a) => a.name === name || `${a.name} agent` === name)?.id;

  const whoIs = (pick: PickChoice): Owner | undefined => {
    if (pick.kind === "unassign") return undefined;
    if (pick.kind === "agent") {
      const aid = agentId(pick.name);
      if (!aid) {
        toast.info(`${pick.name} isn't set up in this workspace`);
        return undefined;
      }
      return { kind: "agent", id: aid, name: pick.name };
    }
    const user =
      pick.name === "You" ? me?.user : members?.find((m) => m.name === pick.name || m.name.split(" ")[0] === pick.name || m.email === pick.person?.email);
    if (!user) {
      toast.info(`${pick.name} isn't in this workspace yet. Invite them from Settings, then assign.`);
      return undefined;
    }
    return { kind: "person", id: user.id, name: user.name.split(" ")[0]!, fullName: user.name, avatarVersion: (user as { avatarVersion?: string }).avatarVersion };
  };

  return {
    /** A built-in status (its kind) or one of the project's own. */
    setStatus: (id: string, to: TaskStatus | StatusDef) => {
      const s: StatusDef = typeof to === "string" ? { id: to, name: to, kind: to } : to;
      const own = s.id !== s.kind ? s.id : undefined;
      update.mutate({ id, change: { status: s.kind, statusId: s.id }, optimistic: { status: s.kind, statusId: own } });
    },
    cycleStatus: (id: string) => {
      const t = tasks.find((x) => x.id === id);
      if (t) update.mutate({ id, change: { status: NEXT_STATUS[t.status] }, optimistic: { status: NEXT_STATUS[t.status], statusId: undefined } });
    },
    /** The task's section; "" takes it out of one. */
    setLabel: (id: string, label: string) => {
      const clean = label.trim().slice(0, 40);
      update.mutate({ id, change: { label: clean }, optimistic: { label: clean || undefined } });
    },
    setPriority: (id: string, priority: Priority) => update.mutate({ id, change: { priority }, optimistic: { priority } }),
    setDue: (id: string, date: Date | null) =>
      update.mutate({ id, change: { due: date }, optimistic: { due: date ? formatDue(date) : undefined, dueDate: date ? iso(date) : undefined } }),
    /** A time on the due date ("HH:MM"), or null for the whole day; and optionally how long it takes, in minutes. */
    setTime: (id: string, time: string | null, duration?: number | null) =>
      update.mutate({
        id,
        change: { dueTime: time, ...(duration !== undefined && { duration }) },
        optimistic: { dueTime: time ?? undefined, ...(duration !== undefined && { duration: duration ?? undefined }) },
      }),
    /** When work on it begins; the server keeps it on or before the due date. */
    setStart: (id: string, date: Date | null) => update.mutate({ id, change: { start: date }, optimistic: { startDate: date ? iso(date) : undefined } }),
    /** Both ends at once, e.g. after dragging a task's span on the calendar. */
    setDates: (id: string, start: Date | null, due: Date | null) =>
      update.mutate({
        id,
        change: { start, due },
        optimistic: { startDate: start ? iso(start) : undefined, due: due ? formatDue(due) : undefined, dueDate: due ? iso(due) : undefined },
      }),
    rename: (id: string, title: string) => update.mutate({ id, change: { title }, optimistic: { title } }),

    /** Assign the lead: an agent, a workspace member, or nobody. People not in the workspace yet can't be assigned. */
    setOwner: (id: string, pick: PickChoice) => {
      if (pick.kind === "unassign") {
        return update.mutate({ id, change: { owner: { kind: "none" } }, optimistic: { owner: UNASSIGNED, live: undefined } });
      }
      const owner = whoIs(pick);
      if (!owner || owner.kind === "pending") return;
      const helpers = (tasks.find((t) => t.id === id)?.helpers ?? []).filter((h) => !same(h, owner));
      update.mutate({
        id,
        change: { owner: { kind: owner.kind, id: owner.id } },
        optimistic: { owner, helpers, ...(owner.kind === "person" ? { live: undefined } : {}) },
      });
    },
    /** The lead and the helpers in one change (a lead of null leaves it unassigned). The lead is never also a helper. */
    setTeam: (id: string, lead: Owner | null, helpers: Owner[]) => {
      const real = (o: Owner | null): o is Exclude<Owner, { kind: "pending" }> => !!o && o.kind !== "pending" && !!o.id;
      const hasLead = real(lead);
      const team = helpers.filter((h): h is Exclude<Owner, { kind: "pending" }> => real(h) && !(hasLead && same(h, lead)));
      const before = qc.getQueryData<ProjectCache>(key)?.tasks.find((t) => t.id === id);
      const leadChanged = !before || !same(before.owner, lead ?? UNASSIGNED);
      update.mutate({
        id,
        change: {
          ...(leadChanged ? { owner: hasLead ? { kind: lead.kind, id: lead.id } : { kind: "none" as const } } : {}),
          helpers: team.map((h) => ({ kind: h.kind, id: h.id })),
        },
        optimistic: { owner: hasLead ? lead : UNASSIGNED, helpers: team, ...(leadChanged && (!hasLead || lead.kind === "person") ? { live: undefined } : {}) },
      });
    },
    /** Who a pick from the people picker is, or undefined (with a message saying why). */
    resolvePick: whoIs,
    /** The task as it is right now, including changes not drawn yet (for several quick changes in a row). */
    current: (id: string) => qc.getQueryData<ProjectCache>(key)?.tasks.find((t) => t.id === id),

    /** Add a task. With auto-assign on, the best-fit agent picks it up. */
    /** Add a task, optionally straight into a status (board lanes) or onto dates (the calendar). */
    add: (title: string, to?: TaskStatus | StatusDef, dates?: Dates) => {
      const status: StatusDef | undefined = typeof to === "string" ? { id: to, name: to, kind: to } : to;
      const aid = autoAssign ? agentId(guessAgent(title)) : undefined;
      // With auto-assign off, what you add is yours.
      const mine: Owner | undefined =
        !autoAssign && me?.user ? { kind: "person", id: me.user.id, name: me.user.name.split(" ")[0]!, fullName: me.user.name } : undefined;
      create.mutate({ title, status, dates, agentId: aid, mine, tempId: `temp-${Date.now()}` });
    },
    remove: (id: string) => remove.mutate(id),
    run: (id: string) => run.mutate(id),

    openDecisionFor,
    /** Approve the agent's work on this task (answers its open "Needs you" item). */
    approve: (taskId: string) => {
      const d = openDecisionFor(taskId);
      if (!d) return toast.info("Nothing is waiting for approval on this task");
      resolve.mutate({ decisionId: d.id, answer: "approved" }, { onSuccess: () => toast.success("Approved") });
    },
    /** Send the work back with notes. */
    requestChanges: (taskId: string, note: string) => {
      const d = openDecisionFor(taskId);
      if (!d) return toast.info("Nothing is waiting for review on this task");
      resolve.mutate({ decisionId: d.id, answer: "changes", note }, { onSuccess: () => toast.success("Sent back with your notes") });
    },
  };
}
