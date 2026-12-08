"use client";

import Link from "next/link";
import { UsersThree } from "@/components/ui/icons";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { teamService } from "@/services";
import type { ApiTeamMember } from "@/lib/api/types";
import { PageBar, PageBody, PageHeader } from "@/components/ui/page";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { PlatformMark, platformOf } from "@/components/agents/platforms";
import { Tip } from "@/components/ui/tooltip";
import { duration } from "@/components/tasks/task-timeline";
import { rise, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

/**
 * Everyone who does the work, people and agents, side by side with the same
 * numbers: what they finished in the last 30 days, what's open or late, the
 * weekly trend, and how they work (agents: time working vs. waiting on
 * people; people: how often and how fast they answered agents).
 */
export function TeamView() {
  const { data, isPending } = useQuery({ queryKey: ["team"], queryFn: teamService.team, staleTime: 30_000 });
  const members = data?.members ?? [];
  // Busiest first: most finished, then most open.
  const busy = (a: ApiTeamMember, b: ApiTeamMember) => b.finished - a.finished || b.open - a.open || a.name.localeCompare(b.name);
  const people = members.filter((m) => m.kind === "person").sort(busy);
  const agents = members.filter((m) => m.kind === "agent").sort(busy);
  const max = Math.max(1, ...members.flatMap((m) => m.trend));

  return (
    <>
      <PageBar crumbs={[{ label: "Team" }]} />
      <PageBody>
        <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="flex flex-col gap-10">
          <motion.div variants={rise}>
            <PageHeader
              title="Team"
              lead="People and agents side by side. Counts are the last 30 days; the bars are tasks finished each week."
            />
          </motion.div>
          {isPending ? (
            <SkeletonRows count={6} lead="avatar" lines={2} meta label="Loading your team" />
          ) : members.length === 0 ? (
            <Empty icon={UsersThree} title="Your team shows up here" size="page">
              Invite people from Settings › Members and add agents from Agents. Each one gets a row with what they finished, what&apos;s open and how they work.
            </Empty>
          ) : (
            <>
              <Group title="Agents" members={agents} max={max} empty="No agents yet. Add one from Agents and hand it a task." />
              <Group title="People" members={people} max={max} empty="Just agents so far. Invite people from Settings › Members." />
            </>
          )}
        </motion.div>
      </PageBody>
    </>
  );
}

const cols = "grid grid-cols-[minmax(0,1.6fr)_repeat(3,56px)_96px_minmax(0,1.5fr)] items-center gap-x-4 max-md:grid-cols-[minmax(0,1fr)_56px_96px]";

function Group({ title, members, max, empty }: { title: string; members: ApiTeamMember[]; max: number; empty: string }) {
  if (!members.length)
    return (
      <motion.section variants={rise} className="flex flex-col">
        <span className="flex h-8 items-center text-[13px] font-semibold text-muted">{title}</span>
        <p className="py-2 text-[13px] text-faint">{empty}</p>
      </motion.section>
    );
  return (
    <motion.section variants={rise} className="flex flex-col">
      <div className={cn(cols, "h-8 text-[12px] text-faint")}>
        <span className="text-[13px] font-semibold text-muted">{title}</span>
        <span className="text-right">Finished</span>
        <span className="text-right max-md:hidden">Open</span>
        <span className="text-right max-md:hidden">Late</span>
        <span>8 weeks</span>
        <span className="max-md:hidden">How they work</span>
      </div>
      {members.map((m) => (
        <Row key={m.id} m={m} max={max} />
      ))}
    </motion.section>
  );
}

function Row({ m, max }: { m: ApiTeamMember; max: number }) {
  const sub = m.kind === "agent" ? (m.platform ? platformOf(m.platform).name : "Runs in Squircle") : m.title || m.role;
  const name = (
    <span className="flex min-w-0 items-center gap-2.5">
      {m.kind === "agent" ? <AgentMark size={22} agent={{ id: m.id, name: m.name }} /> : <PersonAvatar user={{ id: m.id, name: m.name, avatarVersion: m.avatarVersion }} size={22} />}
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-ink">
          {m.name}
          {m.paused && <span className="ml-1.5 text-[12px] font-normal text-faint">Paused</span>}
        </span>
        <span className="flex items-center gap-1 truncate text-[12px] text-faint">
          {m.kind === "agent" && m.platform && <PlatformMark platform={m.platform} size={12} />}
          {sub}
        </span>
      </span>
    </span>
  );
  return (
    <div className={cn(cols, "-mx-2.5 min-h-12 rounded-[10px] px-2.5 py-1.5 transition-colors hover:bg-hover-soft")}>
      {m.kind === "agent" ? (
        <Link href={`/agents?agent=${m.id}`} className="min-w-0">
          {name}
        </Link>
      ) : (
        name
      )}
      <Num n={m.finished} strong />
      <Num n={m.open} className="max-md:hidden" />
      <Num n={m.overdue} className={cn("max-md:hidden", m.overdue > 0 && "text-[#B42318] dark:text-[#F97066]")} />
      <Trend weeks={m.trend} max={max} />
      <span className="truncate text-[12px] text-muted max-md:hidden">{howTheyWork(m)}</span>
    </div>
  );
}

function Num({ n, strong, className }: { n: number; strong?: boolean; className?: string }) {
  return <span className={cn("text-right tabular-nums", strong ? "font-semibold text-ink" : n ? "text-ink-2" : "text-ghost", className)}>{n}</span>;
}

/** Tasks finished per week as small bars, this week last. */
function Trend({ weeks, max }: { weeks: number[]; max: number }) {
  const total = weeks.reduce((a, b) => a + b, 0);
  return (
    <Tip label={`${total} finished in 8 weeks · ${weeks[weeks.length - 1] ?? 0} this week`}>
      <span className="flex h-6 items-end gap-[3px]" aria-label={`Finished per week: ${weeks.join(", ")}`}>
        {weeks.map((n, i) => (
          <motion.span
            key={i}
            initial={{ height: 2 }}
            animate={{ height: Math.max(2, Math.round((n / max) * 22)) }}
            transition={{ type: "spring", stiffness: 300, damping: 30, delay: i * 0.02 }}
            className={cn("w-[7px] rounded-[2px]", n ? (i === weeks.length - 1 ? "bg-accent" : "bg-ink-2/70") : "bg-rule")}
          />
        ))}
      </span>
    </Tip>
  );
}

function howTheyWork(m: ApiTeamMember) {
  if (m.kind === "agent") {
    const a = m.agent;
    if (!a || (!a.finished && !a.questions)) return "No timed work yet";
    const parts = [];
    if (a.finished) parts.push(`Usually ${duration(a.avgWorkingMs)} working`, `${duration(a.avgWaitingMs)} waiting on people`);
    if (a.questions) parts.push(`${a.questions} ${a.questions === 1 ? "question" : "questions"}`);
    if (a.reviewed) parts.push(`${Math.round((a.firstTry / a.reviewed) * 100)}% approved first time`);
    return parts.join(" · ");
  }
  if (!m.answered) return "Hasn't answered an agent yet";
  return `Answered agents ${m.answered} ${m.answered === 1 ? "time" : "times"}, usually within ${duration(m.avgAnswerMs)}`;
}
