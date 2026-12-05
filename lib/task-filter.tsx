"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { useProjectTasks } from "@/hooks/api/use-tasks";
import { useMe } from "@/hooks/api/use-workspace";
import type { UiTask } from "@/services";

/** Whose tasks a task view shows. Personal to each viewer; it isn't saved on the page. */
export type TaskFilter = "all" | "mine" | "agents";

export const TaskFilterContext = createContext<TaskFilter>("all");

/** The project's tasks, narrowed by the view's filter. Use for showing tasks; actions still work on all of them. */
export function useVisibleTasks() {
  return useVisibleTasksFrom(useProjectTasks(), useContext(TaskFilterContext));
}

export function useVisibleTasksFrom(tasks: UiTask[], filter: TaskFilter) {
  const me = useMe().data?.user.id;
  return useMemo(() => {
    // Yours: you lead it or you're helping on it.
    if (filter === "mine")
      return tasks.filter((t) => !!me && ((t.owner.kind === "person" && t.owner.id === me) || !!t.helpers?.some((h) => h.kind === "person" && h.id === me)));
    if (filter === "agents") return tasks.filter((t) => t.owner.kind === "agent");
    return tasks;
  }, [tasks, filter, me]);
}

const key = (block: string) => `sq.taskFilter.${block}`;
const listeners = new Set<() => void>();

function read(block: string): TaskFilter {
  try {
    const v = localStorage.getItem(key(block));
    return v === "mine" || v === "agents" ? v : "all";
  } catch {
    return "all";
  }
}

/** A task view's filter, remembered in this browser. The server render always starts at "all". */
export function useTaskFilter(block: string): [TaskFilter, (f: TaskFilter) => void] {
  const filter = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => read(block),
    () => "all" as TaskFilter,
  );
  const set = (f: TaskFilter) => {
    try {
      if (f === "all") localStorage.removeItem(key(block));
      else localStorage.setItem(key(block), f);
    } catch {
      /* storage can be blocked; nothing to remember then */
    }
    listeners.forEach((l) => l());
  };
  return [filter, set];
}
