"use client";

import { useProjectColor } from "@/lib/project-colors";
import { cn } from "@/lib/utils";

/** The small colored square that stands for a project. Follows the project's live color. */
export function ProjectDot({ projectId, className }: { projectId: string | undefined; className?: string }) {
  const color = useProjectColor(projectId);
  return <span aria-hidden className={cn("size-1.5 shrink-0 rounded-[2px] transition-colors duration-300", className)} style={{ background: color }} />;
}

/**
 * A project's mark in lists like the sidebar: the Squircle shape in the
 * project's colour, a soft fill inside a clear outline.
 */
export function ProjectMark({ projectId, size = 16, className }: { projectId: string | undefined; size?: number; className?: string }) {
  const color = useProjectColor(projectId);
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className={cn("shrink-0 transition-colors duration-300", className)}>
      <path
        d="M12 3.5c6.1 0 8.5 2.4 8.5 8.5s-2.4 8.5-8.5 8.5-8.5-2.4-8.5-8.5 2.4-8.5 8.5-8.5z"
        fill={`color-mix(in oklab, ${color} 22%, transparent)`}
        stroke={color}
        strokeWidth="2.2"
      />
    </svg>
  );
}
