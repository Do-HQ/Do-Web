"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  addDays,
  eachDayOfInterval,
  format,
  isWeekend,
  parseISO,
  startOfDay,
} from "date-fns";
import { CalendarBlank, Plus, X } from "@/components/ui/icons";
import { type } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useCreateProject, useProjects } from "@/hooks/api/use-projects";
import { COLOR_OPTIONS } from "@/lib/project-colors";
import { rise, springLayout, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { DraftDates } from "./plan-view";

type Row = { id: string; title: string; start: string; due: string };
type Section = { id: string; name: string; tasks: Row[] };

let seq = 0;
const uid = () => `s${++seq}`;
const iso = (d: Date) => format(d, "yyyy-MM-dd");

/**
 * Simple mode's new project: no AI. A name, a timeline and your own
 * breakdown into sections and tasks, like a regular project tool. Tasks are
 * yours; dates are optional, or spread evenly across the timeline in one click.
 */
export function SimpleStart() {
  const router = useRouter();
  const create = useCreateProject();
  const count = useProjects().projects.length;
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [start, setStart] = useState(iso(startOfDay(new Date())));
  const [deadline, setDeadline] = useState("");
  const [sections, setSections] = useState<Section[]>([
    { id: uid(), name: "To do", tasks: [] },
  ]);

  const total = sections.reduce((n, s) => n + s.tasks.length, 0);
  const update = (id: string, fn: (s: Section) => Section) =>
    setSections((all) => all.map((s) => (s.id === id ? fn(s) : s)));

  // Every task in order, laid across the weekdays from start to deadline in equal shares.
  const spread = () => {
    if (!deadline || !total) return;
    const days = eachDayOfInterval({
      start: parseISO(start),
      end: parseISO(deadline),
    }).filter((d) => !isWeekend(d));
    if (!days.length) return;
    // Worked out once from the tasks as they are (not inside a state updater, which React may run twice).
    let i = 0;
    const next = sections.map((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        const from = Math.min(
          days.length - 1,
          Math.floor((i * days.length) / total),
        );
        const to = Math.min(
          days.length - 1,
          Math.max(from, Math.floor(((i + 1) * days.length) / total) - 1),
        );
        i++;
        return { ...t, start: iso(days[from]!), due: iso(days[to]!) };
      }),
    }));
    setSections(next);
  };

  const submit = () => {
    if (!name.trim()) return;
    create.mutate(
      {
        name: name.trim(),
        summary: summary.trim() || undefined,
        due: deadline || undefined,
        color: COLOR_OPTIONS[count % COLOR_OPTIONS.length]!.hex,
        tasks: sections.flatMap((s) =>
          s.tasks
            .filter((t) => t.title.trim())
            .map((t) => ({
              title: t.title.trim(),
              label: s.name.trim() || undefined,
              start: t.start || undefined,
              due: t.due || undefined,
            })),
        ),
        start: false,
      },
      { onSuccess: ({ project }) => router.push(`/p/${project.id}`) },
    );
  };

  return (
    <main className="flex flex-1 justify-center px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <motion.div
        variants={stagger(0.06)}
        initial="hidden"
        animate="show"
        className="flex w-full max-w-[680px] flex-col gap-8"
      >
        <motion.div variants={rise} className="flex flex-col gap-2">
          <span className="text-[12px] text-faint">
            New project · Simple mode
          </span>
          <label htmlFor="name" className="sr-only">
            Project name
          </label>
          <input
            id="name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder="Project name"
            className={cn(
              type.title,
              "bg-transparent outline-none placeholder:text-ghost",
            )}
          />
          <label htmlFor="summary" className="sr-only">
            What it&apos;s for
          </label>
          <input
            id="summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            maxLength={300}
            placeholder="What it's for, in a line (optional)"
            className="bg-transparent text-[15px] text-body outline-none placeholder:text-ghost"
          />
        </motion.div>

        <motion.section
          variants={rise}
          aria-labelledby="timeline-h"
          className="flex flex-col gap-2"
        >
          <h2 id="timeline-h" className={type.section}>
            Timeline
          </h2>
          <div className="-ml-2.5 flex flex-wrap items-center gap-1">
            <DateButton
              label="Starts"
              value={start}
              onChange={(v) => setStart(v)}
            />
            <span className="text-ghost">→</span>
            <DateButton
              label="Deadline"
              value={deadline}
              min={start}
              onChange={setDeadline}
              placeholder="Add a deadline"
            />
            {deadline && (
              <button
                type="button"
                onClick={() => setDeadline("")}
                aria-label="Remove the deadline"
                className="inline-flex size-7 items-center justify-center rounded-md text-ghost hover:bg-hover hover:text-ink"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </motion.section>

        <motion.section
          variants={rise}
          aria-labelledby="breakdown-h"
          className="flex flex-col gap-5"
        >
          <div className="flex items-baseline gap-2">
            <h2 id="breakdown-h" className={type.section}>
              Breakdown
            </h2>
            <span className="tabular-nums text-[11px] text-ghost">{total}</span>
            <span className="flex-1" />
            <Button
              variant="quiet"
              size="sm"
              onClick={spread}
              disabled={!deadline || !total}
              title={!deadline ? "Add a deadline first" : undefined}
            >
              Spread dates across the timeline
            </Button>
          </div>

          <AnimatePresence initial={false}>
            {sections.map((s, si) => (
              <motion.div
                key={s.id}
                layout
                transition={springLayout}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="flex flex-col"
              >
                <div className="group flex items-center gap-2">
                  <span className="tabular-nums text-[11px] text-ghost hidden">
                    {String(si + 1).padStart(2, "0")}
                  </span>
                  <input
                    aria-label="Section name"
                    value={s.name}
                    onChange={(e) =>
                      update(s.id, (x) => ({ ...x, name: e.target.value }))
                    }
                    placeholder="Section"
                    maxLength={40}
                    className="min-w-0 flex-1 bg-transparent font-medium text-ink outline-none placeholder:text-ghost"
                  />
                  {sections.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove ${s.name || "section"}`}
                      onClick={() =>
                        setSections((all) => all.filter((x) => x.id !== s.id))
                      }
                      className="inline-flex size-7 items-center justify-center rounded-md text-ghost opacity-0 transition-opacity hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <div className="-mx-2.5 mt-1 flex flex-col">
                  {s.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="group/row flex min-h-9 items-center gap-2 rounded-[9px] px-2.5 transition-colors hover:bg-hover-soft"
                    >
                      <span
                        aria-hidden
                        className="size-3.5 shrink-0 rounded-full border-[1.5px] border-disabled"
                      />
                      <input
                        aria-label="Task"
                        value={t.title}
                        onChange={(e) =>
                          update(s.id, (x) => ({
                            ...x,
                            tasks: x.tasks.map((r) =>
                              r.id === t.id
                                ? { ...r, title: e.target.value }
                                : r,
                            ),
                          }))
                        }
                        className="min-w-0 flex-1 bg-transparent text-ink outline-none"
                      />
                      <DraftDates
                        start={t.start}
                        due={t.due}
                        onChange={(p) =>
                          update(s.id, (x) => ({
                            ...x,
                            tasks: x.tasks.map((r) =>
                              r.id === t.id ? { ...r, ...p } : r,
                            ),
                          }))
                        }
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${t.title}`}
                        onClick={() =>
                          update(s.id, (x) => ({
                            ...x,
                            tasks: x.tasks.filter((r) => r.id !== t.id),
                          }))
                        }
                        className="inline-flex size-7 items-center justify-center rounded-md text-ghost opacity-0 transition-opacity hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100 max-sm:opacity-100"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                  <AddTask
                    onAdd={(title) =>
                      update(s.id, (x) => ({
                        ...x,
                        tasks: [
                          ...x.tasks,
                          { id: uid(), title, start: "", due: "" },
                        ],
                      }))
                    }
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          <button
            type="button"
            onClick={() =>
              setSections((all) => [...all, { id: uid(), name: "", tasks: [] }])
            }
            className="-ml-2.5 inline-flex h-8 items-center gap-2 self-start rounded-md px-2.5 text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <Plus size={13} />
            Add a section
          </button>
        </motion.section>

        <motion.div
          variants={rise}
          className="flex flex-wrap items-center gap-3"
        >
          <Button
            variant="accent"
            size="lg"
            onClick={submit}
            disabled={!name.trim() || create.isPending}
            className="max-sm:w-full"
          >
            {create.isPending ? "Creating…" : "Create project"}
          </Button>
          <span className="text-[12px] text-faint">
            {total
              ? `${total} ${total === 1 ? "task" : "tasks"}, all yours to start with.`
              : "You can add tasks now or on the project page."}
          </span>
        </motion.div>
      </motion.div>
    </main>
  );
}

function AddTask({ onAdd }: { onAdd: (title: string) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="flex h-9 items-center gap-2 rounded-[9px] px-2.5 focus-within:bg-hover-soft">
      <Plus size={13} className="shrink-0 text-faint" />
      <input
        aria-label="Add a task"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && v.trim()) {
            onAdd(v.trim());
            setV("");
          }
        }}
        placeholder="Add a task, then Enter"
        className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
      />
    </div>
  );
}

function DateButton({
  label,
  value,
  onChange,
  placeholder,
  min,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${value ? format(parseISO(value), "EEEE, MMMM d") : "not set"}. Change`}
          className="inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] transition-colors hover:bg-hover"
        >
          <CalendarBlank size={14} className="text-muted" />
          <span className="text-faint">{label}</span>
          <span
            className={cn("font-medium", value ? "text-ink" : "text-ghost")}
          >
            {value
              ? format(parseISO(value), "EEE, MMM d")
              : (placeholder ?? "Pick a date")}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <Calendar
          value={value ? parseISO(value) : undefined}
          onChange={(d) => {
            const v = iso(d);
            onChange(min && v < min ? iso(addDays(parseISO(min), 1)) : v);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
