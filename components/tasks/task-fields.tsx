"use client";

import { useState } from "react";
import { CalendarBlank } from "@/components/ui/icons";
import { useTaskActions } from "@/hooks/api/use-tasks";
import type { Task } from "@/lib/types";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { PeoplePicker } from "@/components/ui/people-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar, parseDue } from "@/components/ui/calendar";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, STATUS_LABEL, type Priority, type TaskStatus } from "@/components/ui/status";

/** Each field is a trigger you pass in (the cell or chip) plus the menu it opens. */

export function StatusMenu({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setStatus } = useTaskActions();
  return (
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent>
        {(["todo", "doing", "done"] as TaskStatus[]).map((s) => (
          <MenuItem key={s} icon={<StatusIcon status={s} size={13} />} checked={task.status === s} onSelect={() => setStatus(task.id, s)}>
            {STATUS_LABEL[s]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function OwnerMenu({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setOwner } = useTaskActions();
  const current = task.owner.kind === "pending" ? "" : task.owner.name;
  return (
    <PeoplePicker
      selected={[current]}
      unassign
      placeholder="Assign to…"
      onPick={(c) => setOwner(task.id, c)}
    >
      {children}
    </PeoplePicker>
  );
}

export function PriorityMenu({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setPriority } = useTaskActions();
  return (
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent>
        {([4, 3, 2, 1, 0] as Priority[]).map((p) => (
          <MenuItem key={p} icon={<PriorityIcon priority={p} />} checked={task.priority === p} onSelect={() => setPriority(task.id, p)}>
            {PRIORITY_LABEL[p]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function DuePicker({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setDue } = useTaskActions();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end">
        <Calendar
          value={(task as { dueDate?: string }).dueDate ? new Date(`${(task as { dueDate?: string }).dueDate}T00:00`) : parseDue(task.due)}
          onChange={(d) => {
            setDue(task.id, d);
            setOpen(false);
          }}
        />
        {task.due && task.due !== "—" && (
          <button
            type="button"
            onClick={() => {
              setDue(task.id, null);
              setOpen(false);
            }}
            className="mt-1 flex h-8 w-full items-center gap-2 rounded-lg px-2 text-[13px] text-muted hover:bg-float-item"
          >
            <CalendarBlank size={14} />
            Clear date
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** When work on the task begins. The server keeps it on or before the due date (moving one past the other brings it along). */
export function StartPicker({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setStart } = useTaskActions();
  const [open, setOpen] = useState(false);
  const start = (task as { startDate?: string }).startDate;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end">
        <Calendar
          value={start ? new Date(`${start}T00:00`) : undefined}
          onChange={(d) => {
            setStart(task.id, d);
            setOpen(false);
          }}
        />
        {start && (
          <button
            type="button"
            onClick={() => {
              setStart(task.id, null);
              setOpen(false);
            }}
            className="mt-1 flex h-8 w-full items-center gap-2 rounded-lg px-2 text-[13px] text-muted hover:bg-float-item"
          >
            <CalendarBlank size={14} />
            Clear start date
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
