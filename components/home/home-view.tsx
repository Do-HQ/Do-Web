"use client";

import { useMe } from "@/hooks/api/use-workspace";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCircle } from "@/components/ui/icons";
import type { Decision } from "@/lib/workspace-store";
import { useDecisions, useResolveDecision } from "@/hooks/api/use-decisions";

const NO_DECISIONS: Decision[] = [];
const NO_RESOLVED: Record<string, string> = {};
import { rise, springLayout, stagger } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Kbd } from "@/components/ui/kbd";
import { ProjectDot } from "@/components/ui/project-dot";
import { useProjectAccent } from "@/lib/project-colors";
import { cn } from "@/lib/utils";
import { PageBar, PageBody, PageHeader, type } from "@/components/ui/page";
import { ProjectList } from "@/components/projects/project-list";
import { HomeInsights } from "./home-insights";
import { HomeFocus, useFocusSummary } from "./home-focus";


function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function HomeView() {
  const first = useMe().data?.user.name.split(" ")[0];
  const { data } = useDecisions();
  const decisions = data?.decisions ?? NO_DECISIONS;
  const resolved = data?.resolved ?? NO_RESOLVED;
  const open = data?.openCount ?? 0;
  // Home shows the three most recent; the rest are a click away in Needs you.
  const shown = decisions.slice(0, 3);
  const allClear = shown.every((d) => resolved[d.id]);

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  // The greeting says how your week looks: your tasks first, then decisions waiting on you.
  const focus = useFocusSummary();
  const decisionsLine = open === 0 ? "" : `${open} ${open === 1 ? "thing needs" : "things need"} a decision from you.`;
  const lead = focus ? [focus, decisionsLine].filter(Boolean).join(" ") : decisionsLine || "Nothing needs you right now. Agents keep working and only come back for decisions.";

  return (
    <>
    <PageBar crumbs={[{ label: "Home" }]} />
    <PageBody>
    <motion.main variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-12">
      <motion.section variants={rise} className="flex flex-col gap-4">
        <PageHeader
          eyebrow={<span suppressHydrationWarning>{today}</span>}
          title={`${greeting()}${first ? `, ${first}` : ""}.`}
          lead={
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={lead} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-pretty">
                {lead}
              </motion.p>
            </AnimatePresence>
          }
        />
        <Link
          href="/new"
          className="-ml-2.5 flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-ghost transition-colors hover:bg-hover"
        >
          <span className="flex-1">Start something, or ask anything…</span>
          <Kbd>⌘K</Kbd>
        </Link>
      </motion.section>

      <HomeFocus />

      <motion.section variants={rise} aria-labelledby="needs-h" className="flex flex-col">
        <div className="mb-2 flex items-baseline gap-2">
          <h2 id="needs-h" className={type.section}>
            Needs you
          </h2>
          <span className="tabular-nums text-[11px] text-ghost">{open}</span>
          <span className="flex-1" />
          <Button asChild variant="quiet" size="sm">
            <Link href="/needs">See all</Link>
          </Button>
        </div>
        <AnimatePresence initial={false} mode="wait">
          {allClear ? (
            <motion.div key="clear" variants={rise} initial="hidden" animate="show" exit="exit" className="flex items-center gap-3 py-5">
              <CheckCircle size={20} className="text-success-ink" />
              <span className="flex-1">
                <span className="font-semibold">You&apos;re all caught up.</span>{" "}
                <span className="text-muted">Agents keep working and only come back for decisions.</span>
              </span>
            </motion.div>
          ) : (
            shown.map((d) => <DecisionRow key={d.id} d={d} result={resolved[d.id]} />)
          )}
        </AnimatePresence>
      </motion.section>

      <HomeInsights />

      <motion.section variants={rise} aria-labelledby="proj-h" className="flex flex-col">
        <div className="mb-2 flex items-baseline gap-2">
          <h2 id="proj-h" className={type.section}>
            Projects
          </h2>
          <span className="flex-1" />
          <Button asChild variant="quiet" size="sm">
            <Link href="/projects">See all</Link>
          </Button>
        </div>
        <ProjectList />
      </motion.section>
    </motion.main>
    </PageBody>
    </>
  );
}

function DecisionRow({ d, result }: { d: Decision; result?: string }) {
  const accent = useProjectAccent(d.projectId);
  const resolveMut = useResolveDecision();
  const router = useRouter();
  const actions: { label: string; result: string; main: boolean }[] = d.options
    ? d.options.map((o) => ({ label: o.label.replace(/^Yes, /, ""), result: o.result, main: false }))
    : [
        ...(d.yes ? [{ ...d.yes, main: true }] : []),
        ...(d.no ? [{ label: d.no.label, result: d.no.result, main: false }] : []),
      ];

  return (
    <motion.div
      layout
      variants={rise}
      initial="hidden"
      animate="show"
      exit="exit"
      transition={springLayout}
      style={accent}
      className={cn("-mx-2.5 flex flex-wrap items-start gap-x-3.5 gap-y-2 rounded-[10px] px-2.5 py-3 transition-opacity duration-300", result && "opacity-75")}
    >
      {d.from.kind === "agent" ? <AgentMark size={18} muted={!!result} className="mt-px" agent={d.from} /> : <PersonAvatar user={{ name: d.from.name }} size={20} />}
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="font-medium text-ink">{d.ask}</span>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-faint">
          {d.from.name} · <ProjectDot projectId={d.projectId} /> {d.project}
        </span>
        <AnimatePresence>
          {result && (
            <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-1 inline-flex items-center gap-1.5 font-medium text-success-ink">
              <Check size={13} weight="bold" />
              {result}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {!result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="-ml-2.5 flex flex-wrap gap-1 pl-8 sm:ml-0 sm:pl-0">
            {actions.map((a) => (
              <Button key={a.label} variant={a.main ? "accent" : "ghost"} onClick={() => resolveMut.mutate({ decision: d, answer: a.main ? "approved" : "declined", label: a.result })}>
                {a.label}
              </Button>
            ))}
            {d.kind === "question" && (
              // A question needs words: answer it in Needs you.
              <Button variant="accent" className="order-first" onClick={() => router.push(`/needs?d=${d.id}`)}>
                Answer
              </Button>
            )}
            {d.taskId && (
              <Button variant="quiet" onClick={() => router.push(`/p/${d.projectId}?task=${d.taskId}`)}>
                Open
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
