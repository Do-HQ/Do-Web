"use client";

import { useProjectColor } from "@/lib/project-colors";
import { cn } from "@/lib/utils";

/** The small colored square that stands for a project. Follows the project's live color. */
export function ProjectDot({ projectId, className }: { projectId: string | undefined; className?: string }) {
  const color = useProjectColor(projectId);
  return <span aria-hidden className={cn("size-1.5 shrink-0 rounded-[2px] transition-colors duration-300", className)} style={{ background: color }} />;
}
