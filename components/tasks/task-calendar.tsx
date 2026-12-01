"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { useVisibleTasks } from "@/lib/task-filter";
import { useMemo, useState } from "react";
import { addMonths, format, startOfMonth } from "date-fns";
import { motion } from "motion/react";
import { toast } from "sonner";
import { CaretLeft, CaretRight } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import { useProjectColor } from "@/lib/project-colors";
import { fromDayKey, type CalItem } from "@/lib/calendar-data";
import { parseDue } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { MonthGrid } from "@/components/calendar/month-grid";
import { DragLayer, type DropFn } from "@/components/calendar/drag";
import { ChipWrapContext } from "@/components/calendar/item-chip";
import { TaskMenu } from "./task-menu";
import { springSoft } from "@/lib/motion";

/** This project's tasks on a month grid. Drag a task to another day to move its due date. Tasks without a due date are listed below. */
export function TaskCalendar() {
  const tasks = useVisibleTasks();
  const projectId = useProject((s) => s.projectId);
  const openTask = useProject((s) => s.openTask);
  const { setDue } = useTaskActions();
  const color = useProjectColor(projectId);
  const [month, setMonth] = useState(() => {
    const first = tasks.map((t) => (t.dueDate ? new Date(`${t.dueDate}T00:00`) : parseDue(t.due))).find(Boolean);
    return startOfMonth(first ?? new Date());
  });
  const [dir, setDir] = useState(0);

  const items = useMemo<CalItem[]>(
    () =>
      tasks.flatMap((t) => {
        const date = t.dueDate ? new Date(`${t.dueDate}T00:00`) : parseDue(t.due);
        return date ? [{ kind: "task" as const, id: t.id, date, title: t.title, projectId, color, task: t }] : [];
      }),
    [tasks, projectId, color],
  );
  const undated = tasks.filter((t) => !t.dueDate && !parseDue(t.due));
  const go = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m, n));
  };

  const drop: DropFn = (item, target) => {
    if (item.kind !== "task") return;
    const day = fromDayKey(target.day);
    const prevISO = (item.task as { dueDate?: string }).dueDate;
    const prev = prevISO ? new Date(`${prevISO}T00:00`) : null;
    setDue(item.task.id, day);
    toast.success(`${item.task.key} is now due ${format(day, "EEE, MMM d")}`, { action: { label: "Undo", onClick: () => setDue(item.task.id, prev) } });
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      <DragLayer />
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => go(-1)} className="size-7">
          <CaretLeft size={14} />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => go(1)} className="size-7">
          <CaretRight size={14} />
        </Button>
        {/* Enter-only so nothing exits during hydration. */}
        <motion.span key={month.toISOString()} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={springSoft} className="ml-1 font-medium">
          {format(month, "MMMM yyyy")}
        </motion.span>
      </div>
      {/* Right-click a task for the same actions as the table and board. */}
      <ChipWrapContext.Provider value={(i, chip) => (i.kind === "task" ? <TaskMenu task={i.task}>{chip}</TaskMenu> : chip)}>
        <MonthGrid month={month} dir={dir} items={items} onOpen={(i) => i.kind === "task" && openTask(i.task.id)} onDrop={drop} />
      </ChipWrapContext.Provider>
      {undated.length > 0 && (
        <p className="text-[12px] text-faint">
          {undated.length} {undated.length === 1 ? "task has" : "tasks have"} no due date:{" "}
          {undated.map((t, i) => (
            <span key={t.id}>
              <TaskMenu task={t}>
                <button type="button" onClick={() => openTask(t.id)} className="text-ink-2 underline-offset-2 hover:underline">
                  {t.title}
                </button>
              </TaskMenu>
              {i < undated.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
