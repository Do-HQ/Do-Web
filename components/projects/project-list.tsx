"use client";

import { ProjectMark } from "@/components/ui/project-dot";
import { useProjectColors } from "@/lib/project-colors";
import Link from "next/link";
import { motion } from "motion/react";
import { useProjects } from "@/hooks/api/use-projects";
import { springSoft } from "@/lib/motion";
import { LiveDot } from "@/components/ui/identity";

/** Rows of projects: used on Home and the Projects page. */
export function ProjectList({
  showSummary = false,
}: {
  showSummary?: boolean;
}) {
  const colors = useProjectColors((s) => s.colors);
  const { projects, isPending, error } = useProjects();
  if (isPending) return <ListSkeleton />;
  if (error) return <p className="py-4 text-faint">{error.message}</p>;
  if (projects.length === 0)
    return (
      <p className="py-4 text-faint">
        No projects yet. Start one from New project.
      </p>
    );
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
          className="h-9 rounded-[9px] bg-hover-soft"
          style={{ opacity: 1 - i * 0.25 }}
        />
      ))}
    </div>
  );
}
