"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { TaskFilterContext, useVisibleTasks } from "@/lib/task-filter";
import { useContext, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretRight, ListChecks, Plus } from "@/components/ui/icons";
import { Tip } from "@/components/ui/tooltip";
import { StatusEditor, StatusOptions } from "./status-editor";
import { useProject } from "@/lib/project-store";
import { springLayout, springSoft } from "@/lib/motion";
import type { Task } from "@/lib/types";
import {
  LiveDot,
  PersonAvatar,
  AgentMark,
} from "@/components/ui/identity";
import {
  PriorityIcon,
  StatusIcon,
  statusOf,
  type StatusDef,
} from "@/components/ui/status";
import { useProjectStatuses } from "@/hooks/api/use-statuses";
import { DuePicker, OwnerMenu, PriorityMenu, SectionPicker } from "./task-fields";
import { HelperStack, TeamChip } from "./task-team";
import { TaskMenu } from "./task-menu";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";


// Phone: status · title · owner avatar. sm+: the full Linear-style row.
const GRID =
  "grid-cols-[18px_minmax(0,1fr)_auto] @[640px]:grid-cols-[18px_52px_18px_minmax(0,1fr)_136px_140px_50px]";

type Item =
  | { kind: "header"; status: StatusDef; count: number; index: number }
  | { kind: "add"; status: StatusDef }
  | { kind: "row"; task: Task };

/**
 * Group headers and rows live in ONE flat animated list. When a task changes
 * status it is the same element, so it glides to its new group instead of
 * disappearing and reappearing.
 */
export function TaskTable() {
  const tasks = useVisibleTasks();
  const filter = useContext(TaskFilterContext);
  const density = useProject((s) => s.ui.density);
  const projectId = useProject((s) => s.projectId);
  const statuses = useProjectStatuses();
  const [stored, toggle] = useOpenGroups(projectId);
  // The group a new task is being typed into, if any.
  const [adding, setAdding] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState(false);
  const isOpen = (s: StatusDef) => stored[s.id] ?? s.kind !== "done";
  const rowH = density === "comfy" ? 38 : 32;

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    // Groups follow the project's status order, the same as the board's columns.
    statuses.forEach((status, index) => {
      const rows = tasks.filter((t) => statusOf(t, statuses).id === status.id);
      out.push({ kind: "header", status, count: rows.length, index });
      if (adding === status.id) out.push({ kind: "add", status });
      if (stored[status.id] ?? status.kind !== "done") rows.forEach((task) => out.push({ kind: "row", task }));
    });
    return out;
  }, [tasks, stored, statuses, adding]);

  // A filter with nothing in it says so; an empty project still shows its statuses, like the board.
  if (tasks.length === 0 && filter !== "all") {
    return (
      <Empty icon={ListChecks} title={filter === "mine" ? "Nothing assigned to you here" : "No agent tasks here"}>
        {filter === "mine" ? "Tasks on this project that you own or help with show up here." : "Hand a task to an agent and it shows up here while the agent works on it."}
      </Empty>
    );
  }

  // Columns respond to the table's own width (a container query), not the window's,
  // so the table stays readable when the sidebar or chat takes space.
  return (
    <div className="@container -mx-2.5">
      {tasks.length === 0 && (
        <Empty icon={ListChecks} title="No tasks yet" className="mx-2.5">
          Add one above, or ask an agent in chat to plan this project.
        </Empty>
      )}
      <AnimatePresence initial={false}>
        {items.map((it) =>
          it.kind === "header" ? (
            <GroupHeader
              key={`h-${it.status.id}`}
              status={it.status}
              count={it.count}
              open={isOpen(it.status)}
              first={it.index === 0}
              last={it.index === statuses.length - 1}
              onToggle={() => toggle(it.status.id, !isOpen(it.status))}
              onAdd={() => setAdding(it.status.id)}
            />
          ) : it.kind === "add" ? (
            <GroupAdd key={`add-${it.status.id}`} status={it.status} onDone={() => setAdding(null)} />
          ) : (
            <TaskRow key={it.task.id} task={it.task} height={rowH} status={statusOf(it.task, statuses)} />
          ),
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => setNewStatus(true)}
        className="mt-2.5 flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] text-faint transition-colors hover:bg-hover hover:text-ink-2"
      >
        <Plus size={12} />
        Add status
      </button>
      <StatusEditor open={newStatus} onOpenChange={setNewStatus} />
    </div>
  );
}

/** Open or closed, by status ID; a status not in here is open unless it's a done one. */
type OpenGroups = Record<string, boolean>;
const DEFAULT_OPEN: OpenGroups = {};
const groupKey = (projectId: string) => `sq.taskGroups.${projectId}`;
const groupListeners = new Set<() => void>();
// One cached object per stored value, so React sees a stable snapshot.
const groupCache = new Map<string, { raw: string | null; value: OpenGroups }>();

function readGroups(projectId: string): OpenGroups {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(groupKey(projectId));
  } catch {
    /* storage can be blocked: use the defaults */
  }
  const hit = groupCache.get(projectId);
  if (hit && hit.raw === raw) return hit.value;
  let value = DEFAULT_OPEN;
  try {
    if (raw)
      value = { ...DEFAULT_OPEN, ...(JSON.parse(raw) as OpenGroups) };
  } catch {
    /* a bad value: start over */
  }
  groupCache.set(projectId, { raw, value });
  return value;
}

/** Which status groups are open in this project, remembered in this browser. */
function useOpenGroups(
  projectId: string,
): [OpenGroups, (id: string, open: boolean) => void] {
  const open = useSyncExternalStore(
    (cb) => {
      groupListeners.add(cb);
      return () => groupListeners.delete(cb);
    },
    () => readGroups(projectId),
    () => DEFAULT_OPEN,
  );
  const toggle = (id: string, next_: boolean) => {
    const next = { ...open, [id]: next_ };
    try {
      localStorage.setItem(groupKey(projectId), JSON.stringify(next));
    } catch {
      /* nothing to remember it in */
    }
    groupListeners.forEach((l) => l());
  };
  return [open, toggle];
}

/**
 * A status group's header: click to show or hide its tasks. On hover, "+"
 * adds a task straight into this status and "⋯" edits, moves or deletes the
 * status, the same as a board column.
 */
function GroupHeader({
  status,
  count,
  open,
  first,
  last,
  onToggle,
  onAdd,
}: {
  status: StatusDef;
  count: number;
  open: boolean;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onAdd: () => void;
}) {
  const reveal = "opacity-0 focus-visible:opacity-100 group-hover/group:opacity-100 data-[state=open]:opacity-100 max-sm:opacity-100";
  return (
    <motion.div
      layout="position"
      transition={springLayout}
      className="group/group mt-2.5 flex h-[34px] items-center gap-1 rounded-md pr-1 transition-colors hover:bg-hover"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex h-full min-w-0 flex-1 items-center gap-2 px-2.5 text-left text-[13px] text-ink"
      >
        <motion.span
          animate={{ rotate: open ? 90 : 0 }}
          transition={springSoft}
          className="inline-flex text-faint"
        >
          <CaretRight size={10} weight="bold" />
        </motion.span>
        <StatusIcon status={status.kind} icon={status.icon} size={12} />
        <span className="truncate font-medium">{status.name}</span>
        <motion.span
          key={count}
          initial={{ opacity: 0, y: -3 }}
          animate={{ opacity: 1, y: 0 }}
          className="tabular-nums text-[11px] text-ghost"
        >
          {count}
        </motion.span>
        {!open && count > 0 && (
          <span className="text-[12px] text-faint">Show</span>
        )}
      </button>
      <Tip label={`New task in ${status.name}`}>
        <button
          type="button"
          aria-label={`New task in ${status.name}`}
          onClick={() => {
            if (!open) onToggle();
            onAdd();
          }}
          className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-md text-faint transition-[opacity,background-color] hover:bg-selected hover:text-ink", reveal)}
        >
          <Plus size={13} />
        </button>
      </Tip>
      <StatusOptions status={status} count={count} first={first} last={last} className={cn("hover:bg-selected", reveal)} />
    </motion.div>
  );
}

/** Type a task's name under a group's header; Enter adds it to that status and keeps the box for the next. */
function GroupAdd({ status, onDone }: { status: StatusDef; onDone: () => void }) {
  const { add } = useTaskActions();
  const [value, setValue] = useState("");
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 36 }}
      exit={{ opacity: 0, height: 0 }}
      transition={springLayout}
      className="flex items-center gap-2.5 overflow-hidden rounded-md bg-hover-soft px-2.5"
    >
      <StatusIcon status={status.kind} icon={status.icon} size={14} />
      <label className="sr-only" htmlFor={`group-add-${status.id}`}>
        New task in {status.name}
      </label>
      <input
        id={`group-add-${status.id}`}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && value.trim()) {
            add(value.trim(), status);
            setValue("");
          }
          if (e.key === "Escape") onDone();
        }}
        onBlur={() => !value.trim() && onDone()}
        placeholder={`New task in ${status.name}, then Enter`}
        className="h-8 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
      />
    </motion.div>
  );
}

const cell = "rounded-md transition-colors hover:bg-hover";

function TaskRow({ task, height, status }: { task: Task; height: number; status: StatusDef }) {
  const { cycleStatus: cycle } = useTaskActions();
  const openTask = useProject((s) => s.openTask);
  const done = task.status === "done";
  return (
    <TaskMenu task={task}>
      <motion.div
        layout="position"
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height }}
        exit={{
          opacity: 0,
          height: 0,
          transition: { duration: 0.18, ease: "easeIn" },
        }}
        transition={springLayout}
        className={cn(
          "grid items-center gap-2.5 overflow-hidden rounded-md px-2.5 transition-colors duration-100 hover:bg-hover-soft data-[state=open]:bg-hover",
          GRID,
        )}
      >
        <PriorityMenu task={task}>
          <button
            type="button"
            aria-label="Priority"
            className={cn(
              cell,
              "hidden size-[22px] items-center justify-center @[640px]:inline-flex",
            )}
          >
            <PriorityIcon priority={task.priority} />
          </button>
        </PriorityMenu>
        <span className="hidden tabular-nums text-[11px] text-ghost @[640px]:inline">
          {task.key}
        </span>
        <button
          type="button"
          onClick={() => cycle(task.id)}
          aria-label={`Status: ${status.name}. Click to change`}
          className="inline-flex size-[18px] items-center justify-center rounded-full active:scale-90"
        >
          <StatusIcon status={task.status} icon={status.icon} />
        </button>
        <button
          type="button"
          onClick={() => openTask(task.id)}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <span
            className={cn(
              "truncate font-medium transition-colors duration-300",
              done ? "text-faint" : "text-ink",
            )}
          >
            {task.title}
          </span>
          <AnimatePresence>
            {task.live && !done && (
              <motion.span
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="hidden items-center gap-1.5 whitespace-nowrap text-[12px] text-accent-ink md:inline-flex"
              >
                <LiveDot />
                {task.live}
              </motion.span>
            )}
          </AnimatePresence>
          {task.live && !done && <LiveDot className="md:hidden" />}
          {task.flag && (
            <span className="hidden whitespace-nowrap text-[12px] text-warn-ink @[640px]:inline">
              {task.flag}
            </span>
          )}
        </button>
        <SectionPicker task={task} tip={task.label}>
          <button
            type="button"
            aria-label={task.label ? `Section: ${task.label}. Change` : "Add to a section"}
            className={cn(
              cell,
              "group/section -mx-1 hidden min-w-0 items-center gap-1.5 px-1 py-1 text-left text-[12px] @[640px]:flex",
              task.label ? "text-muted" : "text-ghost",
            )}
          >
            {task.label ? (
              <>
                <span className="size-1.5 shrink-0 rounded-full bg-disabled" />
                <span className="min-w-0 truncate whitespace-nowrap">{task.label}</span>
              </>
            ) : (
              <span className="opacity-0 transition-opacity group-hover/section:opacity-100 group-focus-visible/section:opacity-100">
                Add section
              </span>
            )}
          </button>
        </SectionPicker>
        <OwnerMenu task={task}>
          <button
            type="button"
            aria-label={`Owner: ${task.owner.kind === "pending" ? "assigning" : task.owner.name}${task.helpers?.length ? `, with ${task.helpers.length} more` : ""}`}
            className={cn(cell, "-mx-1 flex min-w-0 items-center px-1 py-1")}
          >
            <span className="inline-flex items-center @[640px]:hidden">
              {task.owner.kind === "agent" ? (
                <AgentMark size={16} agent={task.owner} />
              ) : task.owner.kind === "person" ? (
                <PersonAvatar
                  user={{
                    ...task.owner,
                    name: task.owner.fullName ?? task.owner.name,
                  }}
                  size={20}
                />
              ) : (
                <AgentMark size={16} muted className="animate-pulse-dot" />
              )}
              <HelperStack helpers={task.helpers ?? []} size={16} className="-ml-1" />
            </span>
            <TeamChip task={task} className="hidden @[640px]:inline-flex" />
          </button>
        </OwnerMenu>
        <DuePicker task={task}>
          <button
            type="button"
            className={cn(
              cell,
              "hidden px-1 py-1 text-right tabular-nums text-[11px] text-ghost @[640px]:block",
            )}
          >
            {task.due ?? "—"}
          </button>
        </DuePicker>
      </motion.div>
    </TaskMenu>
  );
}
