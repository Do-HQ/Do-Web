"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { projectService, type UiProject } from "@/services";
import { qk } from "@/lib/query-client";
import { useProjectColors } from "@/lib/project-colors";

const NO_PROJECTS: UiProject[] = [];

/** Every project in the workspace. Also keeps the shared color store in step with saved colors. */
export function useProjects({ enabled = true }: { enabled?: boolean } = {}) {
  const q = useQuery({ queryKey: qk.projects, queryFn: projectService.list, enabled });
  const data = q.data;
  useEffect(() => {
    if (!data) return;
    const { colors } = useProjectColors.getState();
    const next = { ...colors };
    let changed = false;
    for (const p of data) {
      if (next[p.id] !== p.color) {
        next[p.id] = p.color;
        changed = true;
      }
    }
    if (changed) useProjectColors.setState({ colors: next });
  }, [data]);
  return { ...q, projects: data ?? NO_PROJECTS };
}

/** One project with its tasks (the project page's main query). */
export function useProjectData(id: string) {
  return useQuery({ queryKey: qk.project(id), queryFn: () => projectService.get(id) });
}

/** Saves a project's color (the Customize panel already updates the screen instantly). */
export function useSaveProjectColor(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (color: string) => projectService.update(id, { color }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.projects }),
    onError: (err) => toast.error(err.message),
  });
}

/** Draft a plan for a goal (nothing is saved). */
export function useDraftPlan() {
  return useMutation({ mutationFn: ({ goal, due }: { goal: string; due?: string }) => projectService.draft(goal, due) });
}

/** Create a project, optionally with its plan's tasks, and start the agents on theirs. */
export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: projectService.create,
    onSuccess: ({ project }) => {
      useProjectColors.setState((s) => ({ colors: { ...s.colors, [project.id]: project.color } }));
      return qc.invalidateQueries({ queryKey: qk.projects });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
