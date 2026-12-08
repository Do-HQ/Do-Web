"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowsLeftRight, CalendarBlank, ListChecks, X } from "@/components/ui/icons";
import { type } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { dueToISO, guessAgentName, useDraft, type Plan } from "@/lib/draft-store";
import { rise, springLayout, stagger } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { AgentMark, LiveDot, PersonAvatar } from "@/components/ui/identity";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, type Priority } from "@/components/ui/status";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format, parseISO } from "date-fns";
import { useAgents, useMe } from "@/hooks/api/use-workspace";
import { useCreateProject, useDraftPlan, useProjects } from "@/hooks/api/use-projects";
import { COLOR_OPTIONS } from "@/lib/project-colors";
import { Empty } from "@/components/ui/empty";

/** Counts up while the planner works, so a slow local model doesn't look stuck. */
function useElapsed(running: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const t = setInterval(() => setS(Math.round((Date.now() - start) / 1000)), 1000);
    return () => {
      clearInterval(t);
      setS(0);
    };
  }, [running]);
  return s;
}

export function PlanView() {
  const router = useRouter();
  const { goal, due, plan, setPlan, setName, swapOwner, addTask, removeTask, setTask, moveEnd, reset } = useDraft();
  const agentsData = useAgents().data;
  const agents = useMemo(() => agentsData ?? [], [agentsData]);
  const me = useMe().data?.user;
  const projectCount = useProjects().projects.length;
  const draft = useDraftPlan();
  const create = useCreateProject();
  const [change, setChange] = useState("");
  const asked = useRef<string | null>(null);
  // Set once the project exists, so clearing the draft doesn't send us back to the start.
  const leaving = useRef(false);

  const needsDraft = !!goal.trim() && plan?.goal !== goal;
  const drafting = needsDraft || draft.isPending;
  const elapsed = useElapsed(drafting && !draft.isError);

  const run = () => {
    asked.current = goal;
    // The planner lays tasks out up to the deadline; it reads dates as YYYY-MM-DD.
    draft.mutate({ goal, due: dueToISO(due) }, { onSuccess: (d) => setPlan(goal, d) });
  };

  // No goal (say, after a reload): back to the start.
  useEffect(() => {
    if (!goal.trim() && !leaving.current) router.replace("/new");
  }, [goal, router]);
  // Draft once per goal (the ref keeps React's double effects from asking twice).
  useEffect(() => {
    if (needsDraft && asked.current !== goal) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsDraft, goal]);

  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const agentByName = (name: string) => agents.find((a) => a.name.toLowerCase() === name.toLowerCase() && !a.paused);
  const fallbackAgent = (title: string) => (agentByName(guessAgentName(title)) ?? agents.find((a) => !a.paused))?.id ?? "";

  const { total, agentCount, team } = useMemo(() => {
    const counts = new Map<string, number>();
    let total = 0;
    let agentCount = 0;
    for (const st of plan?.stages ?? [])
      for (const t of st.tasks) {
        total++;
        if (t.owner === "agent" && t.agentId) {
          agentCount++;
          counts.set(t.agentId, (counts.get(t.agentId) ?? 0) + 1);
        }
      }
    return { total, agentCount, team: [...counts.entries()] };
  }, [plan]);

  const submitChange = () => {
    const title = change
      .trim()
      .replace(/^(please\s+)?(add|include|also)\s+(a|an|the)?\s*/i, "")
      .replace(/^./, (c) => c.toUpperCase());
    if (!title) return;
    const agent = fallbackAgent(title);
    addTask(title, agent);
    toast.success(`Added “${title}”${agent ? ` for ${byId.get(agent)?.name}` : ""}`);
    setChange("");
  };

  const createProject = () => {
    if (!plan) return;
    create.mutate(
      {
        name: plan.name.trim() || "New project",
        summary: plan.summary || goal,
        // The person's deadline, else the date the plan is laid out to (the planner's suggestion).
        due: dueToISO(due) ?? (plan.due || undefined),
        color: COLOR_OPTIONS[projectCount % COLOR_OPTIONS.length]!.hex,
        tasks: plan.stages.flatMap((st) =>
          st.tasks.map((t) => ({ title: t.title, label: st.name, agentId: t.owner === "agent" ? t.agentId : undefined, priority: t.priority, start: t.start || undefined, due: t.due || undefined })),
        ),
        start: true,
      },
      {
        onSuccess: ({ project, started }) => {
          toast.success(started ? `Project created. ${started} ${started === 1 ? "task has" : "tasks have"} gone to agents.` : "Project created.");
          leaving.current = true;
          router.push(`/p/${project.id}`);
          // Clear the draft once we're on the project page.
          setTimeout(reset, 1000);
        },
      },
    );
  };

  const you = me?.name || "You";

  return (
    <div className="mx-auto flex w-full max-w-[1168px] flex-1 flex-wrap gap-x-16 gap-y-10 px-4 pb-20 pt-6 sm:px-6 sm:pt-9 md:px-16">
      <main className="flex min-w-0 flex-[999_1_520px] flex-col gap-8">
        <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col gap-2.5">
          <span className="inline-flex items-center gap-2 text-muted" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={drafting ? "a" : draft.isError ? "b" : "c"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
                {draft.isError ? (
                  "The planner couldn't draft this"
                ) : drafting ? (
                  <>
                    Drafting your plan <LiveDot />
                    {elapsed >= 3 && <span className="tabular-nums text-faint">{elapsed}s</span>}
                  </>
                ) : (
                  "Drafted from your description"
                )}
              </motion.span>
            </AnimatePresence>
          </span>
          {plan && !drafting ? (
            <input
              aria-label="Project name"
              value={plan.name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              className={cn(type.title, "-mx-1 rounded-md bg-transparent px-1 outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft")}
            />
          ) : (
            <h1 className={cn(type.title, "text-ghost")}>New project</h1>
          )}
          <p className={cn(type.lead, "max-w-[640px]")}>{plan && !drafting && plan.summary ? plan.summary : goal}</p>
          {plan && !drafting && (
            <p className="mt-1 text-muted">
              {total} {total === 1 ? "task" : "tasks"} · <span className="font-medium text-accent-ink">{agentCount} by agents</span> · {total - agentCount} by you
            </p>
          )}
          {plan && !drafting && <PlanDates plan={plan} deadline={due} onMove={moveEnd} />}
        </motion.div>

        {draft.isError && !drafting && (
          <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col items-start gap-3">
            <p className="text-muted">{draft.error.message}</p>
            <div className="flex gap-1.5">
              <Button variant="accent" onClick={run}>
                Try again
              </Button>
              <Button variant="ghost" onClick={() => router.push("/new")}>
                Change the goal
              </Button>
            </div>
          </motion.div>
        )}

        {drafting && !draft.isError && elapsed >= 8 && (
          <p className="text-faint">The planner runs on a model on your machine in development, so this can take a minute.</p>
        )}

        {plan && !drafting && (
          <>
            <p className="text-faint">Click an owner to hand a task between an agent and you. Nothing starts until you create the project.</p>
            {plan.stages.length === 0 && (
              <Empty icon={ListChecks} title="The plan came back empty">
                Try describing the goal with a little more detail, like who it&apos;s for and when it&apos;s due, then draft it again.
              </Empty>
            )}
            <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="flex flex-col gap-8">
              {plan.stages.map((st, i) => (
                <motion.section key={`${st.name}-${i}`} variants={stagger(0.04)} className="flex flex-col">
                  <motion.h2 variants={rise} className={cn(type.section, "mb-1.5 flex items-center gap-2.5")}>
                    <span className="tabular-nums text-[11px] text-ghost">{String(i + 1).padStart(2, "0")}</span>
                    {st.name}
                  </motion.h2>
                  <AnimatePresence initial={false}>
                    {st.tasks.map((t) => {
                      const agent = byId.get(t.agentId);
                      const isAgent = t.owner === "agent" && !!agent;
                      return (
                        <motion.div
                          key={t.id}
                          variants={rise}
                          exit={{ opacity: 0, height: 0 }}
                          className="group -mx-2.5 flex min-h-10 flex-wrap items-center gap-x-3 gap-y-0.5 rounded-[9px] px-2.5 py-1 transition-colors hover:bg-hover-soft sm:py-0"
                        >
                          <StatusIcon status="todo" />
                          <span className="min-w-0 flex-[1_1_160px] font-medium">{t.title}</span>
                          <DraftPriority value={t.priority} onChange={(priority) => setTask(t.id, { priority })} />
                          <DraftDates start={t.start} due={t.due} onChange={(patch) => setTask(t.id, patch)} />
                          <button
                            type="button"
                            onClick={() => swapOwner(t.id, fallbackAgent(t.title))}
                            aria-label={`Owner: ${isAgent ? agent.name : you}. Click to switch`}
                            className="inline-flex h-[30px] min-w-[136px] items-center gap-2 rounded-md px-2 text-left text-ink-2 transition-colors hover:bg-hover active:scale-[0.98]"
                          >
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={isAgent ? "agent" : "person"}
                                initial={{ opacity: 0, y: 6, scale: 0.8 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -6, scale: 0.8 }}
                                transition={springLayout}
                                className="inline-flex flex-1 items-center gap-2"
                              >
                                {isAgent ? <AgentMark size={15} agent={agent} /> : <PersonAvatar user={me ?? { name: you }} size={18} />}
                                {isAgent ? agent.name : you}
                              </motion.span>
                            </AnimatePresence>
                            <ArrowsLeftRight size={12} className="text-ghost" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${t.title}`}
                            onClick={() => removeTask(t.id)}
                            className="inline-flex size-7 items-center justify-center rounded-md text-ghost opacity-0 transition-opacity hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                          >
                            <X size={12} />
                          </button>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.section>
              ))}
            </motion.div>
          </>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {plan && !drafting && (
            <>
              <label htmlFor="tweak" className="sr-only">
                Add a task
              </label>
              <span className="flex h-10 min-w-[260px] flex-1 items-center gap-2.5">
                <input
                  id="tweak"
                  value={change}
                  onChange={(e) => setChange(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submitChange()}
                  placeholder="Add a task, like “write a blog post”"
                  className="min-w-0 flex-1 bg-transparent text-ink outline-none"
                />
              </span>
              <Button variant="ghost" size="lg" onClick={run} disabled={create.isPending}>
                Draft again
              </Button>
            </>
          )}
          <Button variant="accent" size="lg" onClick={createProject} disabled={!plan || drafting || !total || create.isPending} className="max-sm:w-full">
            {create.isPending ? "Creating…" : "Create project"}
          </Button>
        </div>
      </main>

      <aside aria-label="Agents on this project" className="flex max-w-full flex-[1_1_300px] flex-col gap-9 pt-1.5">
        <div className="flex flex-col gap-4">
          <h2 className="text-[13px] font-semibold">Agents on this project</h2>
          {!team.length && <p className="text-faint">{drafting ? "Choosing agents…" : "No agents yet. Hand a task to one."}</p>}
          <AnimatePresence initial={false}>
            {team.map(([agentId, n]) => {
              const a = byId.get(agentId);
              if (!a) return null;
              return (
                <motion.div key={agentId} layout variants={rise} initial="hidden" animate="show" exit="exit" transition={springLayout} className="flex gap-3">
                  <AgentMark size={18} className="mt-px" agent={a} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span>
                      <span className="font-semibold">{a.name}</span>{" "}
                      <span className="text-faint">
                        · {n} {n === 1 ? "task" : "tasks"}
                      </span>
                    </span>
                    <span className="text-muted">{a.job}</span>
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold">Agents ask you first</h2>
          <p className="text-pretty text-muted">
            Agents never publish, send or spend anything on their own. Each agent task ends with a review step, and the work waits in Needs you until a
            person approves it.
          </p>
        </div>
      </aside>
    </div>
  );
}

/** The planner's priority for a task; click to change it. */
function DraftPriority({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button type="button" aria-label={`Priority: ${PRIORITY_LABEL[value]}`} className="inline-flex h-[30px] items-center gap-1.5 rounded-md px-1.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink">
          <PriorityIcon priority={value} />
          <span className="hidden w-12 text-left sm:inline">{PRIORITY_LABEL[value]}</span>
        </button>
      </MenuTrigger>
      <MenuContent align="end">
        {([4, 3, 2, 1, 0] as Priority[]).map((p) => (
          <MenuItem key={p} icon={<PriorityIcon priority={p} />} checked={p === value} onSelect={() => onChange(p)}>
            {PRIORITY_LABEL[p]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

const day = (iso: string) => format(parseISO(iso), "EEE, MMM d");

/**
 * The plan's dates: when work starts and when it's done, what the tasks add
 * up to, and the planner's view. Without a deadline the end is the planner's
 * suggestion; with a tight one, a warning and a one-click later date.
 * Moving the end stretches every task to fit.
 */
function PlanDates({ plan, deadline, onMove }: { plan: Plan; deadline: string; onMove: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!plan.start || !plan.due) return null;
  const tight = !!deadline && !!plan.suggestedDue && plan.suggestedDue > plan.due;
  const suggested = !deadline;
  return (
    <div className="mt-2 flex max-w-[640px] flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <CalendarBlank size={14} className="text-muted" />
        <span className="font-medium text-ink">{day(plan.start)}</span>
        <ArrowRight size={12} className="text-ghost" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label={`Done by ${day(plan.due)}. Change`} className="-mx-1 rounded-md px-1 font-medium text-ink underline decoration-ghost decoration-dotted underline-offset-4 transition-colors hover:bg-hover">
              {day(plan.due)}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start">
            <Calendar
              value={parseISO(plan.due)}
              onChange={(d) => {
                if (format(d, "yyyy-MM-dd") > plan.start) onMove(format(d, "yyyy-MM-dd"));
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
        {plan.workdays > 0 && <span className="text-faint">· about {plan.workdays} working days</span>}
        {suggested && <span className="text-[12px] font-medium text-accent-ink">· Suggested</span>}
      </div>
      {plan.dateNote && <p className={cn("text-pretty text-[13px]", tight ? "text-warn-ink" : "text-muted")}>{plan.dateNote}</p>}
      {tight && (
        <button type="button" onClick={() => onMove(plan.suggestedDue)} className="self-start text-[13px] font-medium text-accent-ink underline-offset-2 hover:underline">
          Move the end to {day(plan.suggestedDue)}
        </button>
      )}
    </div>
  );
}

/** When a task starts and is due, worked out from the project's dates; click to move either. */
export function DraftDates({ start, due, onChange }: { start: string; due: string; onChange: (patch: { start?: string; due?: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [edge, setEdge] = useState<"start" | "due">("due");
  const s = start ? parseISO(start) : undefined;
  const d = due ? parseISO(due) : undefined;
  const label = !d ? "No date" : !s || start === due ? format(d, "MMM d") : s.getMonth() === d.getMonth() ? `${format(s, "MMM d")}–${format(d, "d")}` : `${format(s, "MMM d")}–${format(d, "MMM d")}`;
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setEdge("due");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={d ? `${s ? `Starts ${format(s, "EEEE, MMMM d")}, due` : "Due"} ${format(d, "EEEE, MMMM d")}` : "Set dates"}
          className="inline-flex h-[30px] w-[92px] items-center justify-end whitespace-nowrap rounded-md px-1.5 text-right tabular-nums text-[12px] text-faint transition-colors hover:bg-hover hover:text-ink"
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end">
        <div role="tablist" aria-label="Which date" className="mb-1.5 flex rounded-[8px] bg-hover-soft p-0.5">
          {(["start", "due"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={edge === k}
              onClick={() => setEdge(k)}
              className={cn("h-7 flex-1 rounded-[6px] text-[12px] font-medium transition-colors", edge === k ? "bg-bg text-ink dark:bg-selected" : "text-muted hover:text-ink")}
            >
              {k === "start" ? `Start${s ? ` · ${format(s, "MMM d")}` : ""}` : `Due${d ? ` · ${format(d, "MMM d")}` : ""}`}
            </button>
          ))}
        </div>
        <Calendar
          key={edge}
          value={edge === "start" ? s : d}
          onChange={(picked) => {
            const iso = format(picked, "yyyy-MM-dd");
            // Start stays on or before due: moving one past the other brings it along.
            if (edge === "start") {
              onChange({ start: iso, ...(due && iso > due ? { due: iso } : {}) });
              setEdge("due");
            } else {
              onChange({ due: iso, ...(start && iso < start ? { start: iso } : {}) });
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
