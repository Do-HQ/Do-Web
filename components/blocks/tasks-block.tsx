"use client";

import { useProjectTasks } from "@/hooks/api/use-tasks";
import { motion } from "motion/react";
import { CalendarBlank, Funnel, Kanban, Rows, User, UsersThree } from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@/components/ui/menu";
import { Tip } from "@/components/ui/tooltip";
import { TaskFilterContext, useTaskFilter, useVisibleTasksFrom, type TaskFilter } from "@/lib/task-filter";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";
import { springLayout } from "@/lib/motion";
import { TaskAdd } from "@/components/tasks/task-add";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskTable } from "@/components/tasks/task-table";
import { TaskCalendar } from "@/components/tasks/task-calendar";
import { cn } from "@/lib/utils";

const FILTERS: { key: TaskFilter; label: string; icon: React.ReactNode }[] = [
  { key: "all", label: "Everyone's tasks", icon: <UsersThree size={14} /> },
  { key: "mine", label: "Assigned to me", icon: <User size={14} /> },
  { key: "agents", label: "Agents' tasks", icon: <AgentGlyph size={14} /> },
];

/** Whose tasks to show: an icon button that opens a short menu. Hidden until hover, unless a filter is on. */
function TaskFilterMenu({ filter, onChange, counts }: { filter: TaskFilter; onChange: (f: TaskFilter) => void; counts: Record<TaskFilter, number> }) {
  const current = FILTERS.find((f) => f.key === filter)!;
  const on = filter !== "all";
  return (
    <Menu>
      <Tip label={on ? `Showing: ${current.label}` : "Filter tasks"}>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label={on ? `Filter: ${current.label}` : "Filter tasks"}
            className={cn(
              "inline-flex h-[26px] items-center gap-1 rounded-sm px-1.5 transition-colors",
              on ? "bg-accent-soft text-accent-ink" : "block-actions text-muted hover:bg-hover hover:text-ink-2",
            )}
          >
            {on ? current.icon : <Funnel size={14} />}
          </button>
        </MenuTrigger>
      </Tip>
      <MenuContent align="end" className="w-[220px]">
        <MenuLabel>Show</MenuLabel>
        {FILTERS.map((f) => (
          <MenuItem key={f.key} icon={f.icon} checked={f.key === filter} hint={String(counts[f.key])} onSelect={() => onChange(f.key)}>
            {f.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

const VIEWS = [
  { key: "table", label: "Table", icon: Rows },
  { key: "board", label: "Board", icon: Kanban },
  { key: "calendar", label: "Calendar", icon: CalendarBlank },
] as const;

export function TasksBlock({ block }: { block: Block }) {
  const all = useProjectTasks();
  const setProps = useProject((s) => s.setBlockProps);
  const view = (block.props?.view as "table" | "board" | "calendar") ?? "table";
  const [filter, setFilter] = useTaskFilter(block.id);
  const counts: Record<TaskFilter, number> = {
    all: all.length,
    mine: useVisibleTasksFrom(all, "mine").length,
    agents: useVisibleTasksFrom(all, "agents").length,
  };
  const shown = counts[filter];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Tasks</h2>
        <span className="tabular-nums text-[11px] text-ghost">{filter === "all" ? all.length : `${shown} of ${all.length}`}</span>
        <span className="flex-1" />
        <TaskFilterMenu filter={filter} onChange={setFilter} counts={counts} />
        <div className="block-actions flex items-center gap-0.5" role="tablist" aria-label="Task view">
          {VIEWS.map((v) => {
            const on = v.key === view;
            const Icon = v.icon;
            return (
              <button
                key={v.key}
                role="tab"
                aria-selected={on}
                onClick={() => setProps(block.id, { view: v.key })}
                className={cn(
                  "relative inline-flex h-[26px] items-center gap-1.5 rounded-sm px-2 text-[12px] font-medium transition-colors",
                  on ? "text-ink" : "text-muted hover:text-ink-2",
                )}
              >
                {on && <motion.span layoutId={`view-${block.id}`} transition={springLayout} className="absolute inset-0 rounded-sm bg-selected" />}
                <Icon size={13} className="relative" />
                <span className="relative">{v.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <TaskAdd inputId={`add-${block.id}`} />
      <TaskFilterContext.Provider value={filter}>
        <motion.div key={view} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
          {view === "table" ? <TaskTable /> : view === "board" ? <TaskBoard scope={block.id} /> : <TaskCalendar />}
        </motion.div>
      </TaskFilterContext.Provider>
    </div>
  );
}
