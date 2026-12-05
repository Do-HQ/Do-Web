"use client";

import { useState } from "react";
import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { toast } from "sonner";
import { Check, DotsSixVertical, Plus, X } from "@/components/ui/icons";
import { useSaveSteps, useTaskDetail } from "@/hooks/api/use-task-detail";
import { newStep, type Step } from "@/lib/agent-steps";

const NO_STEPS: Step[] = [];
import type { Task } from "@/lib/types";
import { LiveDot } from "@/components/ui/identity";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The agent's plan for a task. Finished steps are history and stay put; the
 * rest are a draft you can rename, reorder, remove or add to, and the agent
 * follows your version.
 */
export function TaskSteps({ task }: { task: Task }) {
  const { data, isPending } = useTaskDetail(task.id);
  const saveSteps = useSaveSteps(task.id);
  const steps = data?.steps ?? NO_STEPS;
  // While dragging, order lives here; it's saved once when the drag ends.
  const [dragOrder, setDragOrder] = useState<Step[] | null>(null);
  const done = steps.filter((s) => s.state === "done");
  const open = dragOrder ?? steps.filter((s) => s.state !== "done");
  const [adding, setAdding] = useState("");

  const setSteps = (_taskId: string, all: Step[]) => saveSteps.mutate(all);
  const save = (nextOpen: Step[]) => saveSteps.mutate([...done, ...nextOpen]);
  const commitDrag = () => {
    if (dragOrder) save(dragOrder);
    setDragOrder(null);
  };
  const rename = (id: string, title: string) => save(open.map((s) => (s.id === id ? { ...s, title } : s)));
  const remove = (step: Step) => {
    const before = steps;
    save(open.filter((s) => s.id !== step.id));
    toast.success(`Removed “${step.title}”`, { action: { label: "Undo", onClick: () => setSteps(task.id, before) } });
  };
  const add = () => {
    const title = adding.trim();
    if (!title) return;
    save([...open, newStep(title)]);
    setAdding("");
  };

  const heading = task.status === "todo" ? "Plan" : task.status === "done" ? "What the agent did" : "Steps";
  // A finished task with no plan: the timeline below says what happened.
  if (!isPending && task.status === "done" && steps.length === 0) return null;

  return (
    <div className="flex flex-col">
      <div className="mb-2.5 flex items-baseline gap-2">
        <h3 className="text-[13px] font-semibold text-muted">{heading}</h3>
        {task.status === "todo" && steps.length > 0 && <span className="text-[12px] text-faint">The agent follows these steps. Change them before it starts.</span>}
      </div>
      {!isPending && steps.length === 0 && task.status !== "done" && (
        <p className="mb-1.5 text-[13px] text-faint">No plan yet. The agent drafts one when it starts, or add the steps you want it to follow.</p>
      )}

      {done.map((s, i) => (
        <StepRow key={s.id} step={s} last={i === steps.length - 1} />
      ))}

      <Reorder.Group axis="y" values={open} onReorder={setDragOrder} as="div" className="flex flex-col">
        <AnimatePresence initial={false}>
          {open.map((s, i) => (
            <EditableStep key={s.id} step={s} last={done.length + i === steps.length - 1 && task.status === "done"} onRename={rename} onRemove={remove} onDragEnd={commitDrag} />
          ))}
        </AnimatePresence>
      </Reorder.Group>

      {task.status !== "done" && (
        <div className="flex items-center gap-3.5">
          <span className="flex w-4 shrink-0 justify-center text-faint">
            <Plus size={13} />
          </span>
          <input
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) add();
            }}
            onBlur={add}
            placeholder="Add a step"
            aria-label="Add a step"
            className="-mx-1.5 h-8 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[13px] outline-none placeholder:text-ghost focus:bg-hover-soft"
          />
        </div>
      )}
    </div>
  );
}

function Marker({ state }: { state: Step["state"] }) {
  if (state === "done")
    return (
      <span className="inline-flex size-4 items-center justify-center rounded-full border-[1.5px] border-ink">
        <Check size={8} weight="bold" />
      </span>
    );
  if (state === "doing")
    return (
      <span className="inline-flex size-4 items-center justify-center rounded-full border-[1.5px] border-accent">
        <LiveDot className="size-1.5" />
      </span>
    );
  return <span className="inline-flex size-4 rounded-full border-[1.5px] border-dashed border-disabled" />;
}

function StepRow({ step, last }: { step: Step; last: boolean }) {
  return (
    <div className="flex gap-3.5">
      <span className="flex w-4 shrink-0 flex-col items-center pt-0.5">
        <Marker state={step.state} />
        {!last && <span className="my-1 min-h-3.5 w-[1.5px] flex-1 bg-rule" />}
      </span>
      <span className="flex min-w-0 flex-col pb-4">
        <span className="font-medium text-ink">{step.title}</span>
        {step.agentName && <span className="text-[12px] text-muted">Handed to {step.agentName}</span>}
        {step.detail && <span className="text-[12px] text-faint">{step.detail}</span>}
      </span>
    </div>
  );
}

function EditableStep({
  step,
  last,
  onRename,
  onRemove,
  onDragEnd,
}: {
  step: Step;
  last: boolean;
  onRename: (id: string, title: string) => void;
  onRemove: (s: Step) => void;
  onDragEnd: () => void;
}) {
  const controls = useDragControls();
  const [title, setTitle] = useState(step.title);
  const commit = () => {
    const t = title.trim();
    if (!t) return onRemove(step);
    if (t !== step.title) onRename(step.id, t);
  };
  return (
    <Reorder.Item
      value={step}
      dragListener={false}
      dragControls={controls}
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
      transition={springLayout}
      whileDrag={{ scale: 1.01 }}
      onDragEnd={onDragEnd}
      as="div"
      className="group relative flex gap-3.5 bg-bg"
    >
      <span className="flex w-4 shrink-0 flex-col items-center pt-[7px]">
        <Marker state={step.state} />
        {!last && <span className="my-1 min-h-3 w-[1.5px] flex-1 bg-rule" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col pb-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          aria-label="Step"
          className={cn(
            "-mx-1.5 h-8 min-w-0 rounded-md bg-transparent px-1.5 font-medium outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft",
            step.state === "doing" ? "text-accent-ink" : "text-ink-2",
          )}
        />
        {step.agentName && <span className="-mt-0.5 text-[12px] text-muted">Handed to {step.agentName}</span>}
        {step.detail && <span className="-mt-0.5 text-[12px] text-faint">{step.detail}</span>}
      </span>
      <span className="flex h-8 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
        <button
          type="button"
          aria-label={`Remove step: ${step.title}`}
          onClick={() => onRemove(step)}
          className="inline-flex size-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink"
        >
          <X size={13} />
        </button>
        <button
          type="button"
          aria-label="Drag to reorder"
          onPointerDown={(e) => {
            controls.start(e);
            e.preventDefault();
          }}
          className="inline-flex h-7 w-5 cursor-grab touch-none items-center justify-center rounded-md text-ghost hover:bg-hover active:cursor-grabbing"
        >
          <DotsSixVertical size={14} />
        </button>
      </span>
    </Reorder.Item>
  );
}
