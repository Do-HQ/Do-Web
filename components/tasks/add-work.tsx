"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Envelope, FileText, ListChecks, Plus, Table } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tip } from "@/components/ui/tooltip";
import { useAddOutput } from "@/hooks/api/use-task-detail";
import type { Output, OutputContent } from "@/lib/outputs";
import { cn } from "@/lib/utils";

const newId = () => Math.random().toString(36).slice(2);

/** What a person can add to a task's conversation, each starting empty and ready to fill in. */
const KINDS = [
  { label: "Document", hint: "Notes, a brief or a plan", icon: FileText, start: (): OutputContent => ({ kind: "doc", html: "<p></p>" }) },
  {
    label: "Table",
    hint: "Rows and columns to compare",
    icon: Table,
    start: (): OutputContent => ({ kind: "sheet", columns: ["Column 1", "Column 2", "Column 3"], rows: [["", "", ""], ["", "", ""]] }),
  },
  { label: "Checklist", hint: "Steps to tick off", icon: ListChecks, start: (): OutputContent => ({ kind: "checklist", items: [{ id: newId(), text: "", done: false }] }) },
  { label: "Email", hint: "A draft to send from Gmail or Outlook", icon: Envelope, start: (): OutputContent => ({ kind: "email", to: "", subject: "", body: "" }) },
] as const;

type Kind = (typeof KINDS)[number];

/**
 * The + beside the comment box: add a document, table, checklist or email to
 * the conversation, the same kinds of work an agent hands in. Pick one, name
 * it, and it appears in the thread ready to fill in.
 */
export function AddWork({ taskId, outputs }: { taskId: string; outputs: Output[] }) {
  const add = useAddOutput(taskId);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const [title, setTitle] = useState("");
  const name = useRef<HTMLInputElement>(null);

  const reset = () => {
    setKind(null);
    setTitle("");
  };
  const pick = (k: Kind) => {
    setKind(k);
    setTitle(k.label);
    requestAnimationFrame(() => name.current?.select());
  };
  const create = () => {
    if (!kind || add.isPending) return;
    add.mutate(
      { title: title.trim() || kind.label, content: kind.start(), before: outputs.map((o) => o.id) },
      {
        onSuccess: ({ id }) => {
          setOpen(false);
          reset();
          // Bring the new piece into view once the thread has drawn it.
          if (id) setTimeout(() => document.getElementById(`work-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
        },
      },
    );
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <Tip label="Add a document, table, checklist or email">
        <PopoverTrigger
          aria-label="Add a document, table, checklist or email"
          className="inline-flex size-[34px] shrink-0 items-center justify-center rounded-[9px] text-muted outline-none transition-[background-color,color,scale] duration-150 hover:bg-hover hover:text-ink focus-visible:bg-hover active:scale-[0.96] data-[state=open]:bg-hover data-[state=open]:text-ink"
        >
          <Plus size={15} className={cn("transition-transform duration-150", open && "rotate-45")} />
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="start" side="top" className="w-[264px]">
        <AnimatePresence mode="wait" initial={false}>
          {!kind ? (
            <motion.div key="kinds" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="flex flex-col gap-0.5">
              {KINDS.map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => pick(k)}
                  className="group flex items-center gap-3 rounded-[10px] p-1.5 pr-2.5 text-left outline-none transition-colors duration-150 hover:bg-float-item focus-visible:bg-float-item"
                >
                  <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-float-item text-ink-2 transition-colors duration-150 group-hover:bg-bg group-focus-visible:bg-bg">
                    <k.icon size={16} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[13px] font-medium text-ink">{k.label}</span>
                    <span className="truncate text-[12px] text-muted">{k.hint}</span>
                  </span>
                </button>
              ))}
            </motion.div>
          ) : (
            <motion.form
              key="name"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              onSubmit={(e) => {
                e.preventDefault();
                create();
              }}
              className="flex flex-col gap-2 p-1"
            >
              <label htmlFor="add-work-name" className="flex items-center gap-1.5 text-[12px] text-muted">
                <kind.icon size={13} />
                Name the {kind.label.toLowerCase()}
              </label>
              <input
                id="add-work-name"
                ref={name}
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                onKeyDown={(e) => e.key === "Escape" && (e.preventDefault(), reset())}
                className="h-9 w-full rounded-lg bg-hover-soft px-2.5 text-[16px] text-ink outline-none transition-colors focus:bg-hover sm:text-[13px]"
              />
              <div className="flex justify-end gap-1">
                <button type="button" onClick={reset} className="h-8 rounded-lg px-3 text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink">
                  Back
                </button>
                <button
                  type="submit"
                  disabled={add.isPending}
                  className="h-8 rounded-lg bg-accent-soft px-3 text-[13px] font-medium text-accent-ink transition-[background-color,scale,opacity] duration-150 hover:bg-accent-soft-hover active:scale-[0.96] disabled:opacity-50"
                >
                  {add.isPending ? "Adding…" : `Add ${kind.label.toLowerCase()}`}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}
