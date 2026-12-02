"use client";

import { useState } from "react";
import { CalendarBlank, Check, ListBullets, Plus, X } from "@/components/ui/icons";
import { useTaskActions } from "@/hooks/api/use-tasks";
import type { Task } from "@/lib/types";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { PeoplePicker } from "@/components/ui/people-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar, parseDue } from "@/components/ui/calendar";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, statusOf, type Priority } from "@/components/ui/status";
import { useProjectStatuses, useSections } from "@/hooks/api/use-statuses";
import { StatusEditor } from "./status-editor";
import { cn } from "@/lib/utils";

/** Each field is a trigger you pass in (the cell or chip) plus the menu it opens. */

/** The project's statuses, then "New status…", which moves the task into the new one. */
export function StatusMenu({ task, children }: { task: Task; children: React.ReactNode }) {
  const { setStatus } = useTaskActions();
  const statuses = useProjectStatuses();
  const current = statusOf(task, statuses);
  const [making, setMaking] = useState(false);
  return (
    <>
      <Menu>
        <MenuTrigger asChild>{children}</MenuTrigger>
        <MenuContent className="max-w-[260px]">
          {statuses.map((s) => (
            <MenuItem key={s.id} icon={<StatusIcon status={s.kind} size={13} />} checked={current.id === s.id} onSelect={() => setStatus(task.id, s)}>
              {s.name}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem icon={<Plus size={13} />} onSelect={() => setMaking(true)}>
            New status…
          </MenuItem>
        </MenuContent>
      </Menu>
      <StatusEditor open={making} onOpenChange={setMaking} onCreated={(s) => setStatus(task.id, s)} />
    </>
  );
}

/**
 * Pick a section from the ones the project uses, or type a new one. Used in a
 * popover (rows, cards, the task sheet) and in the task's right-click menu.
 */
export function SectionCommand({ value, onPick }: { value?: string; onPick: (label: string) => void }) {
  const sections = useSections();
  const [q, setQ] = useState("");
  const query = q.trim();
  const shown = sections.filter((s) => s.toLowerCase().includes(query.toLowerCase()));
  const exact = sections.some((s) => s.toLowerCase() === query.toLowerCase());
  const item = "flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] text-ink outline-none transition-colors hover:bg-float-item focus-visible:bg-float-item";
  return (
    <div className="flex w-[240px] flex-col">
      <input
        autoFocus
        value={q}
        maxLength={40}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" && !e.nativeEvent.isComposing && query) {
            e.preventDefault();
            onPick(shown.find((s) => s.toLowerCase() === query.toLowerCase()) ?? query);
          }
        }}
        placeholder={sections.length ? "Find or add a section…" : "Name a section…"}
        aria-label="Section"
        className="mb-1 h-8 rounded-lg bg-hover-soft px-2 text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
      />
      <div className="flex max-h-[240px] flex-col overflow-y-auto">
        {shown.map((s) => (
          <button key={s} type="button" onClick={() => onPick(s)} className={item}>
            <span className="size-1.5 shrink-0 rounded-full bg-disabled" />
            <span className="min-w-0 flex-1 truncate">{s}</span>
            {s === value && <Check size={13} className="text-accent-ink" />}
          </button>
        ))}
        {query && !exact && (
          <button type="button" onClick={() => onPick(query)} className={item}>
            <Plus size={13} className="text-muted" />
            <span className="min-w-0 flex-1 truncate">
              Add <span className="font-medium">“{query}”</span>
            </span>
          </button>
        )}
        {!query && sections.length === 0 && <p className="px-2 py-1.5 text-[12px] text-faint">No sections yet. Type a name and press Enter.</p>}
        {value && (
          <button type="button" onClick={() => onPick("")} className={cn(item, "text-muted")}>
            <X size={13} />
            No section
          </button>
        )}
      </div>
    </div>
  );
}

/** `tip` shows on hover (the full name, where the trigger cuts it short). */
export function SectionPicker({ task, children, align = "start", tip }: { task: Task; children: React.ReactNode; align?: "start" | "end"; tip?: string }) {
  const { setLabel } = useTaskActions();
  const [open, setOpen] = useState(false);
  const trigger = <PopoverTrigger asChild>{children}</PopoverTrigger>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent className="max-w-[280px] break-words">{tip}</TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <PopoverContent align={align} className="p-1.5">
        <SectionCommand
          value={task.label}
          onPick={(l) => {
            if (l !== (task.label ?? "")) setLabel(task.id, l);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export const SectionIcon = ListBullets;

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
