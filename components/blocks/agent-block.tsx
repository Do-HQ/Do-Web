"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { useAgents } from "@/hooks/api/use-workspace";
import { useBlockRuns, useRunBlock } from "@/hooks/api/use-block-runs";
import type { ApiAgent } from "@/lib/api/types";

const NO_AGENTS: ApiAgent[] = [];
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { format } from "date-fns";
import { CaretDown, Clock, Lightning, Play } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { AgentMark, LiveDot } from "@/components/ui/identity";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { rise, springLayout } from "@/lib/motion";
import {
  DAY_SHORT,
  DEFAULT_SCHEDULE,
  describe,
  EVENT_LABEL,
  nextRuns,
  ordinal,
  relativeRun,
  type AgentEvent,
  type Freq,
  type Schedule,
  type Trigger,
} from "@/lib/schedule";
import { cn } from "@/lib/utils";

/** A repeating job for an agent: what to do, who does it, and when. */
export function AgentBlock({ block }: { block: Block }) {
  const setProps = useProject((s) => s.setBlockProps);
  const agents = useAgents().data ?? NO_AGENTS;
  const runs = useBlockRuns(block.id).data;
  const runNow = useRunBlock(block.id);
  const latest = runs?.runs[0];
  const running = runNow.isPending || latest?.status === "queued" || latest?.status === "running";
  const lastDone = runs?.runs.find((r) => r.status === "done" || r.status === "failed");

  const prompt =
    (block.props?.prompt as string) ||
    "Every Monday, check competitor pricing pages and post what changed here.";
  const agentName = (block.props?.agent as string) || "Research";
  const raw = block.props?.schedule as Partial<Schedule> | undefined;
  const schedule: Schedule = useMemo(
    () => ({ ...DEFAULT_SCHEDULE, ...raw }),
    [raw],
  );
  // The schedule keeps the time zone it was set in, so 9:00 means 9:00 where you are.
  const setSchedule = (patch: Partial<Schedule>) =>
    setProps(block.id, { schedule: { ...schedule, ...patch, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } });
  const next = useMemo(() => nextRuns(schedule, 1)[0], [schedule]);

  const status = schedule.paused
    ? "Paused · it won't run until you turn it back on"
    : schedule.trigger === "manual"
      ? "Runs only when you press Run now"
      : schedule.trigger === "event"
        ? `Waiting for the next time ${EVENT_LABEL[schedule.event]}`
        : next
          ? `Next run ${relativeRun(next).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase())}`
          : "No upcoming runs";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-1">
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              className="-ml-1.5 inline-flex h-7 items-center gap-2 rounded-[7px] px-1.5 font-semibold transition-colors hover:bg-hover"
            >
              <AgentMark size={16} agent={{ name: agentName }} />
              {agentName}
              <CaretDown size={10} className="text-faint" />
            </button>
          </MenuTrigger>
          <MenuContent>
            {agents.length === 0 && <p className="max-w-[220px] px-2 py-1.5 text-[12px] text-faint">No agents yet. Add one from Agents, then pick it here.</p>}
            {agents.map((a) => (
              <MenuItem
                key={a.id}
                icon={<AgentMark size={14} muted={a.paused} agent={a} />}
                checked={a.name === agentName}
                hint={a.paused ? "paused" : undefined}
                onSelect={() => setProps(block.id, { agent: a.name })}
              >
                {a.name}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        <SchedulePopover schedule={schedule} onChange={setSchedule}>
          <button
            type="button"
            className="inline-flex h-7 min-w-0 items-center gap-1.5 rounded-[7px] px-1.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            {schedule.trigger === "event" ? (
              <Lightning size={13} />
            ) : (
              <Clock size={13} />
            )}
            <span className={cn("truncate", schedule.paused && "line-through")}>
              {describe(schedule)}
            </span>
          </button>
        </SchedulePopover>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="text-accent-ink"
          onClick={() => runNow.mutate()}
          disabled={running}
        >
          <Play size={12} />
          {running ? "Running…" : "Run now"}
        </Button>
      </div>
      <label htmlFor={`prompt-${block.id}`} className="sr-only">
        Agent job
      </label>
      <textarea
        id={`prompt-${block.id}`}
        defaultValue={prompt}
        rows={2}
        onBlur={(e) => setProps(block.id, { prompt: e.target.value })}
        className="-mx-2 resize-none rounded-lg bg-transparent px-2 py-1 text-[15px] text-body outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft"
      />
      <AnimatePresence mode="wait" initial={false}>
        {running ? (
          <motion.span
            key="run"
            variants={rise}
            initial="hidden"
            animate="show"
            exit="exit"
            className="inline-flex items-center gap-2 text-accent-ink"
          >
            <LiveDot className="size-1.5" />
            Running · working through the job…
          </motion.span>
        ) : (
          <motion.span
            key={`idle-${status}`}
            variants={rise}
            initial="hidden"
            animate="show"
            exit="exit"
            className="text-[12px] text-muted"
          >
            {lastDone && (
              <>
                {lastDone.status === "failed" ? "Last run didn't finish" : "Last run"} {formatDistanceToNowStrict(new Date(lastDone.finishedAt), { addSuffix: true })}
                {lastDone.result && <span className="text-faint"> · “{lastDone.result.slice(0, 90)}{lastDone.result.length > 90 ? "…" : ""}”</span>}
                {" · "}
              </>
            )}
            {status}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Chips<T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-0.5 rounded-[9px] bg-float-item p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative h-[26px] min-w-0 flex-1 whitespace-nowrap rounded-[7px] px-1 text-[12px] font-medium transition-colors",
              on ? "text-ink" : "text-muted hover:text-ink-2",
            )}
          >
            {on && (
              <motion.span
                layoutId={id}
                transition={springLayout}
                className="absolute inset-0 rounded-[7px] bg-bg"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SchedulePopover({
  schedule: s,
  onChange,
  children,
}: {
  schedule: Schedule;
  onChange: (p: Partial<Schedule>) => void;
  children: React.ReactNode;
}) {
  const [dateOpen, setDateOpen] = useState(false);
  const upcoming = nextRuns(s, 3);
  const zone = Intl.DateTimeFormat()
    .resolvedOptions()
    .timeZone.replace(/_/g, " ");
  const label = "text-[12px] text-muted";

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[min(390px,calc(100vw-24px))] flex-col gap-4 overflow-y-auto p-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <span className={label}>Runs</span>
          <Chips<Trigger>
            id="sch-trigger"
            value={s.trigger}
            onChange={(trigger) => onChange({ trigger })}
            options={[
              { value: "schedule", label: "On a schedule" },
              { value: "event", label: "On an event" },
              { value: "manual", label: "By hand" },
            ]}
          />
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          {s.trigger === "schedule" && (
            <motion.div
              key="sched"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <span className={label}>Repeat</span>
                <Chips<Freq>
                  id="sch-freq"
                  value={s.freq}
                  onChange={(freq) =>
                    onChange({
                      freq,
                      date:
                        freq === "once" && !s.date
                          ? format(new Date(), "yyyy-MM-dd")
                          : s.date,
                    })
                  }
                  options={[
                    { value: "once", label: "Once" },
                    { value: "daily", label: "Daily" },
                    { value: "weekdays", label: "Weekdays" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                  ]}
                />
              </div>

              {s.freq === "weekly" && (
                <div className="flex flex-col gap-1.5">
                  <span className={label}>On</span>
                  <div className="flex justify-between gap-1">
                    {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                      const on = s.days.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          aria-label={
                            [
                              "Sunday",
                              "Monday",
                              "Tuesday",
                              "Wednesday",
                              "Thursday",
                              "Friday",
                              "Saturday",
                            ][d]
                          }
                          onClick={() =>
                            onChange({
                              days: on
                                ? s.days.filter((x) => x !== d)
                                : [...s.days, d],
                            })
                          }
                          className={cn(
                            "size-8 rounded-full text-[12px] font-medium transition-colors",
                            on
                              ? "bg-accent-soft text-accent-ink"
                              : "text-muted hover:bg-float-item",
                          )}
                        >
                          {DAY_SHORT[d]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {s.freq === "monthly" && (
                <label className="flex items-center justify-between gap-3">
                  <span className={label}>Day of the month</span>
                  <span className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={s.monthDay}
                      onChange={(e) =>
                        onChange({
                          monthDay: Math.min(
                            31,
                            Math.max(1, Number(e.target.value) || 1),
                          ),
                        })
                      }
                      className="h-8 w-14 rounded-lg bg-float-item px-2 text-right tabular-nums text-[13px] outline-none focus:bg-hover"
                    />
                    <span className="w-6 text-[12px] text-faint">
                      {ordinal(s.monthDay).replace(String(s.monthDay), "")}
                    </span>
                  </span>
                </label>
              )}

              {s.freq === "once" && (
                <div className="flex items-center justify-between gap-3">
                  <span className={label}>Date</span>
                  <Popover open={dateOpen} onOpenChange={setDateOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="h-8 rounded-lg bg-float-item px-2.5 text-[13px] transition-colors hover:bg-hover"
                      >
                        {s.date
                          ? format(
                              new Date(`${s.date}T00:00`),
                              "EEE, MMM d, yyyy",
                            )
                          : "Pick a date"}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end">
                      <Calendar
                        value={s.date ? new Date(`${s.date}T00:00`) : undefined}
                        onChange={(d) => {
                          onChange({ date: format(d, "yyyy-MM-dd") });
                          setDateOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              )}

              <label className="flex items-center justify-between gap-3">
                <span className={label}>Time</span>
                <input
                  type="time"
                  value={s.time}
                  step={300}
                  onChange={(e) =>
                    e.target.value && onChange({ time: e.target.value })
                  }
                  className="h-8 rounded-lg bg-float-item px-2 tabular-nums text-[13px] outline-none focus:bg-hover"
                />
              </label>
              <span className="-mt-2.5 text-right text-[11px] text-faint">
                {zone}
              </span>
            </motion.div>
          )}

          {s.trigger === "event" && (
            <motion.div
              key="event"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-1"
            >
              <span className={cn(label, "mb-0.5")}>When</span>
              {(Object.keys(EVENT_LABEL) as AgentEvent[]).map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-pressed={s.event === e}
                  onClick={() => onChange({ event: e })}
                  className={cn(
                    "flex h-8 items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors",
                    s.event === e
                      ? "bg-float-item text-ink"
                      : "text-ink-2 hover:bg-float-item",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      s.event === e ? "bg-accent" : "bg-disabled",
                    )}
                  />
                  {EVENT_LABEL[e].replace(/^\w/, (c) => c.toUpperCase())}
                </button>
              ))}
            </motion.div>
          )}

          {s.trigger === "manual" && (
            <motion.p
              key="manual"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[12px] leading-snug text-faint"
            >
              The agent waits until someone presses Run now. Good for jobs you
              only need now and then.
            </motion.p>
          )}
        </AnimatePresence>

        {s.trigger === "schedule" && (
          <div className="flex flex-col gap-1">
            <span className={label}>Next runs</span>
            {upcoming.length ? (
              upcoming.map((d) => (
                <span
                  key={d.toISOString()}
                  className="tabular-nums text-[13px] text-ink-2"
                >
                  {relativeRun(d)}
                </span>
              ))
            ) : (
              <span className="text-[13px] text-faint">
                {s.paused
                  ? "Paused"
                  : "Nothing upcoming. Check the days or date."}
              </span>
            )}
          </div>
        )}

        <label className="-mx-1 flex items-center justify-between rounded-lg px-1 pt-1">
          <span className="text-[13px]">Paused</span>
          <Switch
            checked={s.paused}
            onCheckedChange={(paused) => onChange({ paused })}
          />
        </label>
      </PopoverContent>
    </Popover>
  );
}
