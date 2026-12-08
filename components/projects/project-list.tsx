"use client";

import { ProjectMark } from "@/components/ui/project-dot";
import { useProjectColors } from "@/lib/project-colors";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useArchiveProject, useProjects } from "@/hooks/api/use-projects";
import type { UiProject } from "@/services";
import { CaretRight, Kanban } from "@/components/ui/icons";
import { springSoft } from "@/lib/motion";
import { LiveDot } from "@/components/ui/identity";
import { Empty } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";

/** Rows of projects: used on Home and the Projects page (which also lists the archived ones). */
export function ProjectList({
  showSummary = false,
  showArchived = false,
}: {
  showSummary?: boolean;
  showArchived?: boolean;
}) {
  const colors = useProjectColors((s) => s.colors);
  const { projects, archived, isPending, error } = useProjects();
  if (isPending) return <ListSkeleton />;
  if (error) return <p className="py-4 text-faint">{error.message}</p>;
  return (
    <div className="flex flex-col gap-8">
      {projects.length === 0 ? (
        <Empty
          icon={Kanban}
          title={archived.length ? "No active projects" : "No projects yet"}
          action={
            <Button asChild variant="accent" size="sm">
              <Link href="/new">New project</Link>
            </Button>
          }
        >
          {archived.length
            ? "Start a new one, or restore an archived project below."
            : "Describe a goal and Squircle drafts the plan, or start from a blank page. Agents pick up their tasks as soon as you create it."}
        </Empty>
      ) : (
        <Rows projects={projects} colors={colors} showSummary={showSummary} />
      )}
      {showArchived && archived.length > 0 && <Archived projects={archived} />}
    </div>
  );
}

/** Archived projects, folded away until you open them, each one click from coming back. */
function Archived({ projects }: { projects: UiProject[] }) {
  const [open, setOpen] = useState(false);
  const { restore, pending } = useArchiveProject();
  return (
    <section aria-label="Archived projects" className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="-mx-2.5 flex h-8 items-center gap-1.5 self-start rounded-[8px] px-2.5 text-[13px] text-muted transition-colors hover:bg-hover-soft hover:text-ink"
      >
        <motion.span animate={{ rotate: open ? 90 : 0 }} transition={springSoft} className="inline-flex">
          <CaretRight size={11} />
        </motion.span>
        Archived
        <span className="tabular-nums text-[11px] text-ghost">{projects.length}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={springSoft} className="overflow-hidden">
            <div className="flex flex-col pt-1">
              {projects.map((p) => (
                <div key={p.id} className="group -mx-2.5 flex min-h-[40px] items-center gap-3 rounded-[9px] px-2.5 py-1.5 transition-colors hover:bg-hover-soft">
                  <span className="opacity-50">
                    <ProjectMark projectId={p.id} size={14} />
                  </span>
                  <Link href={`/p/${p.id}`} className="min-w-0 flex-1 truncate text-muted hover:text-ink">
                    {p.name}
                  </Link>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => restore(p)}
                    className="h-7 shrink-0 rounded-[7px] px-2.5 text-[12px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Rows({ projects, colors, showSummary }: { projects: UiProject[]; colors: Record<string, string>; showSummary: boolean }) {
  return (
    // Columns follow the list's own width (the sidebar and chat take space), so names never get squeezed.
    <div className="@container flex flex-col">
      {projects.map((p) => {
        const pr = p.progress ?? { pct: 0, agents: "", working: false };
        return (
          <Link
            key={p.id}
            href={`/p/${p.id}`}
            className="-mx-2.5 grid min-h-[40px] grid-cols-[14px_minmax(0,1fr)_52px] items-center gap-3 rounded-[9px] px-2.5 py-1.5 transition-colors hover:bg-hover-soft @[560px]:grid-cols-[14px_minmax(0,1fr)_120px_52px] @[720px]:grid-cols-[14px_minmax(0,1fr)_120px_140px_52px]"
          >
            <ProjectMark projectId={p.id} size={14} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{p.name}</span>
              {showSummary && (
                <span className="truncate text-[12px] text-faint">
                  {p.summary}
                </span>
              )}
            </span>
            <span className="hidden items-center gap-2 @[560px]:flex">
              <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-track">
                <motion.span
                  className="block h-full rounded-full"
                  style={{ background: colors[p.id] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pr.pct}%` }}
                  transition={{ ...springSoft, delay: 0.2 }}
                />
              </span>
              <span className="tabular-nums text-[11px] text-faint">
                {pr.pct}%
              </span>
            </span>
            <span className="hidden min-w-0 items-center gap-1.5 truncate text-[12px] text-muted @[720px]:inline-flex">
              {pr.working && <LiveDot />}
              {pr.agents}
            </span>
            <span className="text-right tabular-nums text-[11px] text-ghost">
              {p.due}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="skeleton h-9 rounded-[9px]"
          style={{ opacity: 1 - i * 0.25 }}
        />
      ))}
    </div>
  );
}
