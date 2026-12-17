"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/lib/query-client";
import { focusKey } from "@/hooks/api/use-insights";
import { toTask, type ApiTask, type ApiProject } from "@/lib/api/types";
import type { UiTask } from "@/services";

type ProjectCache = { project: unknown; tasks: UiTask[] };
type LiveEvent = { type: string; data: Record<string, unknown> };

/**
 * Keeps the cache in step with what everyone else (people and agents) is
 * doing. Events arrive from our own server (/api/live), which relays them
 * from the private API. The browser reconnects by itself if the stream drops.
 */
export function useLiveUpdates(projectId?: string) {
  const qc = useQueryClient();
  useEffect(() => {
    // Several events often arrive together (an agent finishing a step sends a
    // few): refetch once after they settle instead of once per event.
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const soon = (key: readonly unknown[]) => {
      const id = JSON.stringify(key);
      clearTimeout(timers.get(id));
      timers.set(id, setTimeout(() => {
        timers.delete(id);
        qc.invalidateQueries({ queryKey: key });
      }, 400));
    };
    const src = new EventSource(`/api/live${projectId ? `?project=${encodeURIComponent(projectId)}` : ""}`);
    let wasOpen = false;

    src.addEventListener("ready", () => {
      // After a reconnect, catch up on anything missed while offline.
      if (wasOpen) {
        qc.invalidateQueries({ queryKey: qk.decisions });
        qc.invalidateQueries({ queryKey: qk.inbox });
        qc.invalidateQueries({ queryKey: qk.agentActivity });
        qc.invalidateQueries({ queryKey: qk.usage });
        qc.invalidateQueries({ queryKey: qk.knowledge });
        qc.invalidateQueries({ queryKey: qk.members });
        if (projectId) qc.invalidateQueries({ queryKey: qk.project(projectId) });
      }
      wasOpen = true;
    });

    src.onmessage = (msg) => {
      let ev: LiveEvent;
      try {
        ev = JSON.parse(msg.data);
      } catch {
        return;
      }
      const d = ev.data;
      const taskId = (d.taskId ?? d.id) as string | undefined;
      // Anything on the project can be a line in its Activity.
      if (projectId) soon(qk.activity(projectId));
      switch (ev.type) {
        case "task.created":
        case "task.updated": {
          const t = toTask(d as unknown as ApiTask);
          qc.setQueryData<ProjectCache>(qk.project(t.projectId), (old) => {
            if (!old) return old;
            const i = old.tasks.findIndex((x) => x.id === t.id);
            if (i === -1) return ev.type === "task.created" ? { ...old, tasks: [...old.tasks, t] } : old;
            const tasks = old.tasks.slice();
            tasks[i] = t;
            return { ...old, tasks };
          });
          qc.invalidateQueries({ queryKey: qk.task(t.id) });
          // A task's dates, owner or status change what's pressing, and what waits on what.
          qc.invalidateQueries({ queryKey: focusKey });
          qc.invalidateQueries({ queryKey: ["impact"] });
          break;
        }
        case "task.deleted":
          if (projectId) qc.setQueryData<ProjectCache>(qk.project(projectId), (old) => old && { ...old, tasks: old.tasks.filter((x) => x.id !== d.id) });
          break;
        case "steps.updated":
        case "outputs.updated":
        case "comment.created":
        case "comment.updated":
        case "comment.deleted":
          if (taskId) qc.invalidateQueries({ queryKey: qk.task(taskId) });
          break;
        case "message.created":
        case "message.updated":
        case "message.deleted":
          if (projectId) qc.invalidateQueries({ queryKey: qk.chat(projectId) });
          break;
        case "decision.created":
        case "decision.resolved":
          qc.invalidateQueries({ queryKey: qk.decisions });
          if (d.taskId) qc.invalidateQueries({ queryKey: qk.task(d.taskId as string) });
          break;
        case "project.updated":
          qc.invalidateQueries({ queryKey: qk.projects });
          qc.invalidateQueries({ queryKey: qk.project((d as unknown as ApiProject).id) });
          break;
        case "calendar.updated":
          qc.invalidateQueries({ queryKey: qk.calendar });
          break;
        case "code.updated":
          if (taskId) {
            qc.invalidateQueries({ queryKey: qk.taskCode(taskId) });
            qc.invalidateQueries({ queryKey: qk.task(taskId) });
          }
          break;
        case "repo.updated":
          if (d.projectId) qc.invalidateQueries({ queryKey: qk.projectRepo(String(d.projectId)) });
          break;
        case "integrations.updated":
          qc.invalidateQueries({ queryKey: qk.integrations });
          break;
        case "billing.updated":
          qc.invalidateQueries({ queryKey: qk.billing });
          break;
        case "files.updated":
          qc.invalidateQueries({ queryKey: qk.files(String(d.blockId)) });
          break;
        case "block.ran":
          qc.invalidateQueries({ queryKey: qk.blockRuns(String(d.blockId)) });
          break;
        case "project.created":
          qc.invalidateQueries({ queryKey: qk.projects });
          break;
        case "members.updated":
          // Someone joined, left, was removed or changed role: people lists,
          // mentions and task owners (their tasks are unassigned) all follow.
          qc.invalidateQueries({ queryKey: qk.members });
          qc.invalidateQueries({ queryKey: qk.projects });
          if (projectId) qc.invalidateQueries({ queryKey: qk.project(projectId) });
          break;
        case "access.removed":
          // You were removed from this workspace: nothing here is yours to see any more.
          src.close();
          qc.clear();
          toast.info("You were removed from this workspace.");
          window.location.assign("/home");
          return;
        case "access.changed":
          // Your role changed: reload what you can see. The stream reconnects with the right access.
          qc.invalidateQueries();
          break;
        case "inbox.updated":
          // Everyone hears it; only the person it's for refreshes.
          if (d.userId === qc.getQueryData<{ user: { id: string } }>(qk.me)?.user?.id) {
            qc.invalidateQueries({ queryKey: qk.inbox });
          }
          break;
        case "agents.activity":
          // An agent started, moved on or finished: what it's doing and the plan's usage changed.
          soon(qk.agentActivity);
          soon(qk.usage);
          break;
        case "knowledge.updated":
          soon(qk.knowledge);
          break;
        case "agent.updated":
          qc.invalidateQueries({ queryKey: ["agents"] }); // the list, activity and permissions
          qc.invalidateQueries({ queryKey: qk.agents });
          qc.invalidateQueries({ queryKey: qk.agentActivity });
          break;
      }
      // Decisions change how many things agents are waiting on.
      if (ev.type.startsWith("decision.")) soon(qk.agentActivity);
    };
    return () => {
      src.close();
      timers.forEach(clearTimeout);
    };
  }, [projectId, qc]);
}
