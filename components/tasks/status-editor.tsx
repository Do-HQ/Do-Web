"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, DotsThree, PencilSimple, Trash } from "@/components/ui/icons";
import { KIND_LABEL, StatusIcon, type StatusDef, type TaskStatus } from "@/components/ui/status";
import { isBuiltin, useProjectStatuses, useStatusActions } from "@/hooks/api/use-statuses";
import { cn } from "@/lib/utils";

const KINDS: TaskStatus[] = ["todo", "doing", "done"];

/**
 * Name a new status (or rename one) and say what kind it is: not started, in
 * progress or done. The kind is what reminders, progress and agents go by.
 * `onCreated` gets a new status, so the task that asked for it can move in.
 */
export function StatusEditor({
  open,
  onOpenChange,
  status,
  defaultKind = "doing",
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** The status to edit; leave out to make a new one. */
  status?: StatusDef;
  defaultKind?: TaskStatus;
  onCreated?: (s: StatusDef) => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={status ? "Edit status" : "New status"}
      description={status ? undefined : "It becomes a column on the board and a group in the table."}
      className="sm:w-[min(420px,calc(100vw-32px))]"
    >
      {/* Keyed so it starts fresh each time it opens. */}
      {open && <Form key={status?.id ?? "new"} status={status} defaultKind={defaultKind} onCreated={onCreated} close={() => onOpenChange(false)} />}
    </Modal>
  );
}

function Form({ status, defaultKind, onCreated, close }: { status?: StatusDef; defaultKind: TaskStatus; onCreated?: (s: StatusDef) => void; close: () => void }) {
  const a = useStatusActions();
  const [name, setName] = useState(status?.name ?? "");
  const [kind, setKind] = useState<TaskStatus>(status?.kind ?? defaultKind);
  const fixedKind = !!status && isBuiltin(status.id);

  const submit = () => {
    if (!name.trim()) return;
    if (status) {
      if (name.trim() !== status.name) a.rename(status.id, name);
      if (kind !== status.kind) a.setKind(status.id, kind);
    } else {
      const s = a.add(name, kind);
      if (s) onCreated?.(s);
    }
    close();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] text-muted">Name</span>
        <input
          autoFocus
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder="In review"
          className="h-9 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
        />
      </label>
      <fieldset className="flex flex-col gap-1.5" disabled={fixedKind}>
        <legend className="mb-1.5 text-[12px] text-muted">{fixedKind ? "Kind (fixed for this status)" : "Kind"}</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-[10px] bg-hover-soft p-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] text-[12px] transition-colors disabled:opacity-60",
                kind === k ? "bg-bg font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:bg-selected" : "text-muted hover:text-ink",
              )}
            >
              <StatusIcon status={k} size={12} />
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" variant="accent" size="sm" disabled={!name.trim()}>
          {status ? "Save" : "Add status"}
        </Button>
      </div>
    </form>
  );
}

/**
 * A status's own menu, on its board column and its table group: edit its name
 * and kind, move it, or delete it (not the built-ins). `horizontal` says
 * "left/right" (board columns) instead of "up/down" (table groups).
 */
export function StatusOptions({
  status,
  count,
  first,
  last,
  horizontal = false,
  className,
}: {
  status: StatusDef;
  count: number;
  first: boolean;
  last: boolean;
  horizontal?: boolean;
  className?: string;
}) {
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
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-faint transition-[opacity,background-color] hover:bg-hover hover:text-ink",
              className,
            )}
          >
            <DotsThree size={16} />
          </button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<PencilSimple size={13} />} onSelect={() => setEditing(true)}>
            Edit status
          </MenuItem>
          {!first && (
            <MenuItem icon={horizontal ? <ArrowLeft size={13} /> : <ArrowUp size={13} />} onSelect={() => a.move(status.id, -1)}>
              {horizontal ? "Move left" : "Move up"}
            </MenuItem>
          )}
          {!last && (
            <MenuItem icon={horizontal ? <ArrowRight size={13} /> : <ArrowDown size={13} />} onSelect={() => a.move(status.id, 1)}>
              {horizontal ? "Move right" : "Move down"}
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
