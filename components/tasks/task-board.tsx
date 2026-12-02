"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { useVisibleTasks } from "@/lib/task-filter";
import { useRef, useState, type SyntheticEvent } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useDragControls,
  type PanInfo,
} from "motion/react";
import { ArrowLeft, ArrowRight, CalendarBlank, DotsThree, PencilSimple, Plus, Trash } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import { springLayout } from "@/lib/motion";
import type { Task } from "@/lib/types";
import { useMedia } from "@/hooks/use-media";
import { LiveDot, OwnerChip } from "@/components/ui/identity";
import {
  PriorityIcon,
  PRIORITY_LABEL,
  StatusIcon,
  statusOf,
  type StatusDef,
} from "@/components/ui/status";
import { isBuiltin, useProjectStatuses, useStatusActions } from "@/hooks/api/use-statuses";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { DuePicker, OwnerMenu, PriorityMenu, SectionPicker } from "./task-fields";
import { StatusEditor } from "./status-editor";
import { TaskMenu } from "./task-menu";
import { cn } from "@/lib/utils";

/** Which column (a status ID), if any, is under a viewport point. */
function columnAt(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const s = (el as HTMLElement).dataset?.column;
    if (s) return s;
  }
  return null;
}

/**
 * Same tasks as the table, by status. Each status is a lane and each task a
 * card with the same controls as a table row: status, priority, owner and due
 * date, and a click opens it. With a mouse or trackpad, drag a card into
 * another lane; on touch screens the board scrolls sideways and the status
 * circle moves a card. Each lane can add a task straight into its status.
 */
export function TaskBoard({ scope }: { scope: string }) {
  const tasks = useVisibleTasks();
  const statuses = useProjectStatuses();
  const { setStatus } = useTaskActions();
  const [hover, setHover] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const canDrag = useMedia("(pointer: fine)");


  return (
    <LayoutGroup id={`board-${scope}`}>
      {/* Lanes sit side by side once there's room for three readable ones (by the board's own width,
          not the window's, so the sidebar and chat are counted); until then they scroll sideways. */}
      <div className="@container">
        {/* Lanes share the width down to a readable 232px each; past that the board scrolls sideways. */}
        <div
          style={{ "--lanes": statuses.length } as React.CSSProperties}
          className={cn(
            "-mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-2 pt-1 sm:mx-0 sm:px-0 @[780px]:grid @[780px]:snap-none @[780px]:grid-cols-[repeat(var(--lanes),minmax(232px,1fr))_auto]",
            // Three lanes always fit: let a dragged card float free of the board's edges.
            statuses.length <= 3 && "@[780px]:overflow-visible",
          )}
        >
          {statuses.map((status, i) => {
            const cards = tasks.filter((t) => statusOf(t, statuses).id === status.id);
            return (
              <section
                key={status.id}
                data-column={status.id}
                aria-label={`${status.name}, ${cards.length} tasks`}
                className={cn(
                  "group/lane flex w-[272px] max-w-[85vw] shrink-0 snap-start flex-col gap-1.5 rounded-[14px] p-1.5 transition-colors duration-200 @[780px]:w-auto @[780px]:max-w-none",
                  hover === status.id
                    ? "bg-accent-soft/60"
                    : "bg-float/70 dark:bg-hover-soft",
                )}
              >
                <header className="flex h-8 items-center gap-2 pl-2 pr-1">
                  <StatusIcon status={status.kind} size={13} />
                  <span className="min-w-0 truncate font-medium text-ink" title={status.name}>
                    {status.name}
                  </span>
                  <span className="tabular-nums text-[12px] text-faint">
                    {cards.length}
                  </span>
                  <LaneMenu status={status} count={cards.length} first={i === 0} last={i === statuses.length - 1} />
                </header>
                <AnimatePresence initial={false}>
                  {cards.map((t) => (
                    <Card
                      key={t.id}
                      task={t}
                      scope={scope}
                      draggable={canDrag}
                      onHover={setHover}
                      status={status}
                      onDrop={(to) => {
                        setHover(null);
                        const next = statuses.find((s) => s.id === to);
                        if (next && next.id !== status.id) setStatus(t.id, next);
                      }}
                    />
                  ))}
                </AnimatePresence>
                {cards.length === 0 && (
                  <p className="pointer-events-none rounded-[11px] px-3 py-5 text-center text-[12px] text-ghost">
                    {canDrag ? "No tasks. Drag one here." : "No tasks"}
                  </p>
                )}
                <LaneAdd status={status} />
              </section>
            );
          })}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-11 w-[200px] shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-[14px] px-3 text-[13px] text-faint transition-colors hover:bg-hover-soft hover:text-ink-2 @[780px]:w-auto"
          >
            <Plus size={13} />
            Add status
          </button>
        </div>
      </div>
      <StatusEditor open={adding} onOpenChange={setAdding} />
    </LayoutGroup>
  );
}

/** Keeps a control's clicks and keys from also opening the card. (Drags start only off controls; see Card.) */
const own = {
  onClick: (e: SyntheticEvent) => e.stopPropagation(),
  onKeyDown: (e: SyntheticEvent) => e.stopPropagation(),
};

const chip =
  "inline-flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[12px] transition-colors hover:bg-hover dark:hover:bg-selected";

function Card({
  task: t,
  scope,
  draggable,
  status,
  onHover,
  onDrop,
}: {
  task: Task;
  scope: string;
  draggable: boolean;
  status: StatusDef;
  onHover: (s: string | null) => void;
  onDrop: (s: string | null) => void;
}) {
  const openTask = useProject((s) => s.openTask);
  const { cycleStatus: cycle } = useTaskActions();
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);
  const controls = useDragControls();
  const done = t.status === "done";
  const hasDue = !!t.due && t.due !== "—";

  const point = (info: PanInfo) => ({
    x: info.point.x - window.scrollX,
    y: info.point.y - window.scrollY,
  });

  return (
    <TaskMenu task={t}>
      <motion.div
        layout
        layoutId={`${scope}-card-${t.id}`}
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={springLayout}
        drag={draggable}
        // The card starts its own drags, and only when the press isn't on one of its controls,
        // so the priority, owner and date menus open normally.
        dragListener={false}
        dragControls={controls}
        onPointerDown={(e) => {
          // Left button only: a right-click opens the task menu instead.
          if (
            draggable &&
            e.button === 0 &&
            !(e.target as Element).closest("button, input, a")
          )
            controls.start(e);
        }}
        dragSnapToOrigin
        dragMomentum={false}
        dragElastic={0.18}
        whileDrag={{ scale: 1.03, rotate: 1.2, zIndex: 40, cursor: "grabbing" }}
        onDragStart={() => {
          moved.current = true;
          setDragging(true);
        }}
        onDrag={(_, info) => {
          const p = point(info);
          onHover(columnAt(p.x, p.y));
        }}
        onDragEnd={(_, info) => {
          const p = point(info);
          setDragging(false);
          onDrop(columnAt(p.x, p.y));
          setTimeout(() => (moved.current = false), 0);
        }}
        onClick={(e) => {
          // Menus and pickers on the card render in a portal, but React still bubbles their clicks
          // here; only a click that's really on the card opens the task.
          if (moved.current || !e.currentTarget.contains(e.target as Node)) return;
          openTask(t.id);
        }}
        onKeyDown={(e) =>
          e.target === e.currentTarget && e.key === "Enter" && openTask(t.id)
        }
        role="button"
        tabIndex={0}
        aria-label={`${t.key} ${t.title}, ${status.name}. Open task`}
        className={cn(
          "group/card relative select-none rounded-[11px] outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
          draggable && "cursor-grab",
          dragging && "pointer-events-none",
        )}
      >
        <div
          className={cn(
            "flex flex-col gap-2 rounded-[11px] bg-bg p-2.5 pb-2 transition-colors dark:bg-hover group-data-[state=open]/card:bg-hover-soft dark:group-data-[state=open]/card:bg-selected",
            dragging && "bg-float",
          )}
        >
          {/* Priority and key, like the start of a table row. */}
          <div className="flex h-5 items-center gap-1.5">
            <PriorityMenu task={t}>
              <button
                type="button"
                aria-label={`Priority: ${PRIORITY_LABEL[t.priority]}`}
                {...own}
                className="-ml-1 inline-flex size-6 items-center justify-center rounded-md transition-colors hover:bg-hover dark:hover:bg-selected"
              >
                <PriorityIcon priority={t.priority} />
              </button>
            </PriorityMenu>
            <span className="tabular-nums text-[11px] text-ghost">{t.key}</span>
            <SectionPicker task={t} align="end" tip={t.label}>
              <button
                type="button"
                {...own}
                aria-label={t.label ? `Section: ${t.label}. Change` : "Add to a section"}
                className={cn(
                  chip,
                  "-mr-1 ml-auto h-5 min-w-0 max-w-[60%] text-[11px]",
                  t.label
                    ? "text-muted"
                    : "text-ghost opacity-0 focus-visible:opacity-100 group-hover/card:opacity-100 max-sm:hidden",
                )}
              >
                {t.label ? (
                  <>
                    <span className="size-1.5 shrink-0 rounded-full bg-disabled" />
                    <span className="truncate">{t.label}</span>
                  </>
                ) : (
                  "Section"
                )}
              </button>
            </SectionPicker>
          </div>

          <div className="flex items-start gap-2">
            <button
              type="button"
              {...own}
              onClick={(e) => {
                e.stopPropagation();
                cycle(t.id);
              }}
              aria-label={`Status: ${status.name}. Click to change`}
              className="mt-[2px] inline-flex shrink-0 rounded-full active:scale-90"
            >
              <StatusIcon status={t.status} />
            </button>
            <span
              className={cn(
                "line-clamp-3 text-pretty font-medium leading-snug",
                done
                  ? "text-faint line-through decoration-faint/60"
                  : "text-ink",
              )}
            >
              {t.title}
            </span>
          </div>

          {t.live && !done && (
            <span className="inline-flex items-center gap-1.5 pl-6 text-[12px] text-accent-ink">
              <LiveDot />
              <span className="truncate">{t.live}</span>
            </span>
          )}
          {t.flag && (
            <span className="pl-6 text-[12px] text-warn-ink">{t.flag}</span>
          )}

          {/* Owner and due date, each its own control. */}
          <div className="-mx-1 flex items-center gap-1">
            <OwnerMenu task={t}>
              <button
                type="button"
                {...own}
                aria-label={`Owner: ${t.owner.kind === "pending" ? "assigning" : t.owner.name}. Change`}
                className={cn(chip, "min-w-0 max-w-[70%]")}
              >
                <OwnerChip owner={t.owner} />
              </button>
            </OwnerMenu>
            <DuePicker task={t}>
              <button
                type="button"
                {...own}
                aria-label={hasDue ? `Due ${t.due}. Change` : "Set a due date"}
                className={cn(
                  chip,
                  "ml-auto tabular-nums",
                  hasDue
                    ? "text-muted"
                    : "text-ghost opacity-0 focus-visible:opacity-100 group-hover/card:opacity-100 max-sm:opacity-100",
                )}
              >
                <CalendarBlank size={12} />
                {hasDue ? t.due : "Date"}
              </button>
            </DuePicker>
          </div>
        </div>
      </motion.div>
    </TaskMenu>
  );
}

/** "New task" at the bottom of a lane: type, press Enter, and it lands in this status. */
function LaneAdd({ status }: { status: StatusDef }) {
  const { add } = useTaskActions();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 items-center gap-2 rounded-[10px] px-2 text-[13px] text-faint transition-colors hover:bg-hover hover:text-ink-2 dark:hover:bg-hover"
      >
        <Plus size={13} />
        New task
      </button>
    );
  }
  return (
    <div className="rounded-[11px] bg-bg p-2 dark:bg-hover">
      <label className="sr-only" htmlFor={`lane-add-${status.id}`}>
        New task in {status.name}
      </label>
      <input
        id={`lane-add-${status.id}`}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && value.trim()) {
            add(value.trim(), status);
            setValue("");
          }
          if (e.key === "Escape") {
            setValue("");
            setOpen(false);
          }
        }}
        onBlur={() => !value.trim() && setOpen(false)}
        placeholder="Task name, then Enter"
        className="h-7 w-full bg-transparent px-1 text-[16px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-ghost sm:text-[13px]"
      />
    </div>
  );
}

/** A lane's own menu: edit its name and kind, move it, or remove it (not the built-ins). */
function LaneMenu({ status, count, first, last }: { status: StatusDef; count: number; first: boolean; last: boolean }) {
  const a = useStatusActions();
  const statuses = useProjectStatuses();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const builtin = isBuiltin(status.id);
  const fallback = statuses.find((s) => s.id === status.kind)?.name ?? "its kind";
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label={`${status.name} options`}
            className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md text-faint opacity-0 transition-[opacity,background-color] hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover/lane:opacity-100 data-[state=open]:opacity-100 max-sm:opacity-100"
          >
            <DotsThree size={16} />
          </button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<PencilSimple size={13} />} onSelect={() => setEditing(true)}>
            Edit status
          </MenuItem>
          {!first && (
            <MenuItem icon={<ArrowLeft size={13} />} onSelect={() => a.move(status.id, -1)}>
              Move left
            </MenuItem>
          )}
          {!last && (
            <MenuItem icon={<ArrowRight size={13} />} onSelect={() => a.move(status.id, 1)}>
              Move right
            </MenuItem>
          )}
          {!builtin && (
            <>
              <MenuSeparator />
              <MenuItem icon={<Trash size={13} />} danger onSelect={() => (count ? setConfirm(true) : a.remove(status.id))}>
                Delete status
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
      <StatusEditor open={editing} onOpenChange={setEditing} status={status} />
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete “${status.name}”?`}
        description={`Its ${count} ${count === 1 ? "task moves" : "tasks move"} to ${fallback}. Nothing else changes.`}
        className="sm:w-[min(400px,calc(100vw-32px))]"
      >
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
              a.remove(status.id);
            }}
          >
            Delete status
          </Button>
        </div>
      </Modal>
    </>
  );
}
