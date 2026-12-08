"use client";

import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { projectService } from "@/services";
import { qk } from "@/lib/query-client";
import { useProject } from "@/lib/project-store";
import { BUILTIN_STATUSES, type StatusDef, type TaskStatus } from "@/components/ui/status";
import { useProjectData } from "./use-projects";
import { useProjectTasks } from "./use-tasks";

type ProjectCache = Awaited<ReturnType<typeof projectService.get>>;

const KIND_ORDER: Record<TaskStatus, number> = { todo: 0, doing: 1, done: 2 };

/** The current project's task statuses, in board order. */
export function useProjectStatuses(): StatusDef[] {
  const projectId = useProject((s) => s.projectId);
  return useProjectData(projectId).data?.project.statuses ?? BUILTIN_STATUSES;
}

/** The sections already used in this project, A to Z. */
export function useSections(): string[] {
  const tasks = useProjectTasks();
  return useMemo(
    () => [...new Set(tasks.map((t) => t.label).filter((l): l is string => !!l))].sort((a, b) => a.localeCompare(b)),
    [tasks],
  );
}

/** Add, rename, re-kind and remove a project's statuses. Changes show at once and roll back if the save fails. */
export function useStatusActions() {
  const projectId = useProject((s) => s.projectId);
  const statuses = useProjectStatuses();
  const qc = useQueryClient();
  const key = qk.project(projectId);

  const save = useMutation({
    mutationFn: (list: StatusDef[]) => projectService.update(projectId, { statuses: list }),
    onMutate: async (list) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ProjectCache>(key);
      qc.setQueryData<ProjectCache>(key, (old) => old && { ...old, project: { ...old.project, statuses: list } });
      return { prev };
    },
    onError: (err, _l, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      toast.error(err.message);
    },
    // Tasks in a removed or re-kinded status moved on the server.
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  return {
    /** A new status after the last one of its kind. Returns it, so a task can move straight in. */
    add: (name: string, kind: TaskStatus, icon?: string): StatusDef | undefined => {
      const clean = name.trim().slice(0, 40);
      if (!clean) return;
      if (statuses.length >= 20) {
        toast.info("A project can have up to 20 statuses.");
        return;
      }
      const s: StatusDef = { id: `s-${crypto.randomUUID().slice(0, 12)}`, name: clean, kind, ...(icon ? { icon } : {}) };
      let at = 0;
      statuses.forEach((x, i) => {
        if (KIND_ORDER[x.kind] <= KIND_ORDER[kind]) at = i + 1;
      });
      save.mutate([...statuses.slice(0, at), s, ...statuses.slice(at)]);
      return s;
    },
    /** Change a status's name, kind or icon in one save. The built-ins keep their kind; an empty icon means its kind's. */
    edit: (id: string, patch: { name?: string; kind?: TaskStatus; icon?: string }) => {
      const name = patch.name?.trim().slice(0, 40);
      save.mutate(
        statuses.map((s) => {
          if (s.id !== id) return s;
          const next: StatusDef = { ...s, ...(name ? { name } : {}), ...(patch.kind && !isBuiltin(id) ? { kind: patch.kind } : {}) };
          if (patch.icon !== undefined) {
            if (patch.icon) next.icon = patch.icon;
            else delete next.icon;
          }
          return next;
        }),
      );
    },
    /** Its tasks go back to the built-in status of the same kind. */
    remove: (id: string) => save.mutate(statuses.filter((s) => s.id !== id)),
    move: (id: string, by: -1 | 1) => {
      const i = statuses.findIndex((s) => s.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= statuses.length) return;
      const next = [...statuses];
      [next[i], next[j]] = [next[j]!, next[i]!];
      save.mutate(next);
    },
  };
}

export const isBuiltin = (id: string) => BUILTIN_STATUSES.some((s) => s.id === id);
