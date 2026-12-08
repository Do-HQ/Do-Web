"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import * as CM from "@radix-ui/react-context-menu";

import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import {
  CalendarBlank,
  CaretRight,
  Check,
  Copy,
  CornersOut,
  LinkSimple,
  Play,
  Trash,
  User,
  X,
} from "@/components/ui/icons";
import { useTaskActions } from "@/hooks/api/use-tasks";
import { useProject } from "@/lib/project-store";
import type { Task } from "@/lib/types";
import { Calendar, parseDue } from "@/components/ui/calendar";
import { PeopleCommand } from "@/components/ui/people-picker";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, statusOf, type Priority } from "@/components/ui/status";
import { useProjectStatuses } from "@/hooks/api/use-statuses";
import { SectionCommand, SectionIcon } from "./task-fields";
import { useTeamPick } from "./task-team";
import { cn } from "@/lib/utils";

const surface = "float-surface z-[60] min-w-[224px] rounded-xl bg-float p-1.5 outline-none";
const row =
  "flex h-8 cursor-default select-none items-center gap-2.5 rounded-lg px-2 text-[13px] text-ink outline-none transition-colors data-[highlighted]:bg-float-item data-[state=open]:bg-float-item";

function Item({ icon, children, hint, checked, danger, ...props }: CM.ContextMenuItemProps & { icon?: ReactNode; hint?: string; checked?: boolean; danger?: boolean }) {
  return (
    <CM.Item {...props} className={cn(row, danger && "text-[#B42318] dark:text-[#F97066]")}>
      <span className={cn("inline-flex w-4 justify-center", danger ? "" : "text-muted")}>{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {hint && <span className="text-[11px] text-faint">{hint}</span>}
      {checked && <Check size={13} className="text-accent-ink" />}
    </CM.Item>
  );
}

function Sub({ icon, label, value, children, className }: { icon: ReactNode; label: string; value?: string; children: ReactNode; className?: string }) {
  return (
    <CM.Sub>
      <CM.SubTrigger className={row}>
        <span className="inline-flex w-4 justify-center text-muted">{icon}</span>
        <span className="flex-1">{label}</span>
        {value && <span className="max-w-[96px] truncate text-[12px] text-faint">{value}</span>}
        <CaretRight size={11} className="text-faint" />
      </CM.SubTrigger>
      <CM.Portal>
        <CM.SubContent sideOffset={6} alignOffset={-6} collisionPadding={12} className={cn(surface, className)}>
          {children}
        </CM.SubContent>
      </CM.Portal>
    </CM.Sub>
  );
}

const Sep = () => <CM.Separator className="my-1 h-px bg-float-item" />;

/**
 * Everything you can do to a task, on a right-click (or a long press on
 * touch, or the menu key) wherever the task shows: the table, the board and
 * the calendar. Wrap the task's row, card or chip in it.
 */
export function TaskMenu({ task, children }: { task: Task; children: ReactElement }) {
  const a = useTaskActions();
  const openTask = useProject((s) => s.openTask);
  const projectId = useProject((s) => s.projectId);
  const [confirm, setConfirm] = useState(false);
  const statuses = useProjectStatuses();
  const team = useTeamPick(task);
  const status = statusOf(task, statuses);

  const dueISO = (task as { dueDate?: string }).dueDate;
  const startISO = (task as { startDate?: string }).startDate;
  const due = dueISO ? new Date(`${dueISO}T00:00`) : parseDue(task.due);
  const owner = task.owner.kind === "pending" ? "" : task.owner.name;
  const agentOwned = task.owner.kind === "agent";

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.info(text);
    }
  };

  return (
    <>
      <CM.Root modal={false}>
        <CM.Trigger asChild>{children}</CM.Trigger>
        <CM.Portal>
          <CM.Content collisionPadding={12} className={surface}>
            <p className="truncate px-2 pb-1 pt-0.5 text-[12px] text-faint">
              <span className="tabular-nums">{task.key}</span> · {task.title}
            </p>
            <Item icon={<CornersOut size={14} />} hint="↵" onSelect={() => openTask(task.id)}>
              Open
            </Item>
            <Sep />

            <Sub icon={<StatusIcon status={task.status} icon={status.icon} size={13} />} label="Status" value={status.name}>
              {statuses.map((s) => (
                <Item key={s.id} icon={<StatusIcon status={s.kind} icon={s.icon} size={13} />} checked={status.id === s.id} onSelect={() => a.setStatus(task.id, s)}>
                  {s.name}
                </Item>
              ))}
            </Sub>

            <Sub icon={<SectionIcon size={14} />} label="Section" value={task.label} className="w-auto">
              {/* The box keeps its keys; the menu's own type-to-jump would take them otherwise. */}
              <div onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}>
                <SectionCommand
                  value={task.label}
                  onPick={(l) => {
                    if (l !== (task.label ?? "")) a.setLabel(task.id, l);
                    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
                  }}
                />
              </div>
            </Sub>

            <Sub icon={<PriorityIcon priority={task.priority} />} label="Priority" value={task.priority ? PRIORITY_LABEL[task.priority] : undefined}>
              {([4, 3, 2, 1, 0] as Priority[]).map((p) => (
                <Item key={p} icon={<PriorityIcon priority={p} />} checked={task.priority === p} onSelect={() => a.setPriority(task.id, p)}>
                  {PRIORITY_LABEL[p]}
                </Item>
              ))}
            </Sub>

            <Sub
              icon={<User size={14} />}
              label="Assign"
              value={owner ? owner + (team.helpers.length ? ` +${team.helpers.length}` : "") : undefined}
              className="w-[260px]"
            >
              {/* The search box keeps its keys; the menu's own type-to-jump would take them otherwise. */}
              <div onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}>
                {/* The first pick leads; later ones help, and picking a helper again takes them off. */}
                <PeopleCommand
                  selected={team.selected}
                  unassign={!!team.lead}
                  placeholder={team.lead ? "Add someone to help…" : "Assign to…"}
                  onPick={(c) => {
                    team.pick(c);
                    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
                  }}
                />
              </div>
            </Sub>

            <Sub icon={<CalendarBlank size={14} />} label="Due date" value={task.due && task.due !== "—" ? task.due : undefined}>
              {/* The calendar brings its own Today / Tomorrow / Next week. */}
              <div className="px-1 py-1">
                <Calendar value={due ?? undefined} onChange={(d) => a.setDue(task.id, d)} />
              </div>
              {due && (
                <>
                  <Sep />
                  <Item icon={<X size={13} />} onSelect={() => a.setDue(task.id, null)}>
                    Clear date
                  </Item>
                </>
              )}
            </Sub>

            <Sub icon={<CalendarBlank size={14} />} label="Start date" value={startISO ? format(parseISO(startISO), "MMM d") : undefined}>
              <div className="px-1 py-1">
                <Calendar value={startISO ? parseISO(startISO) : undefined} onChange={(d) => a.setStart(task.id, d)} />
              </div>
              {startISO && (
                <>
                  <Sep />
                  <Item icon={<X size={13} />} onSelect={() => a.setStart(task.id, null)}>
                    Clear start date
                  </Item>
                </>
              )}
            </Sub>

            {agentOwned && task.status !== "done" && (
              <>
                <Sep />
                <Item icon={<Play size={13} />} onSelect={() => a.run(task.id)}>
                  Run {owner} now
                </Item>
              </>
            )}

            <Sep />
            <Item icon={<LinkSimple size={14} />} onSelect={() => copy(`${window.location.origin}/p/${projectId}?task=${task.id}`, "Link")}>
              Copy link
            </Item>
            <Item icon={<Copy size={14} />} onSelect={() => copy(task.key, "ID")}>
              Copy ID
            </Item>
            <Sep />
            <Item icon={<Trash size={14} />} danger onSelect={() => setConfirm(true)}>
              Delete…
            </Item>
          </CM.Content>
        </CM.Portal>
      </CM.Root>

      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${task.key}?`}
        description={`“${task.title}” and its comments will be deleted. This can't be undone.`}
        className="sm:w-[min(400px,calc(100vw-32px))]"
      >
        <div className="flex flex-col">
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="soft"
              size="sm"
              className="text-[#B42318] dark:text-[#F97066]"
              onClick={() => {
                setConfirm(false);
                a.remove(task.id);
              }}
            >
              Delete task
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
