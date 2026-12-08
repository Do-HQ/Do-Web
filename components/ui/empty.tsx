"use client";

import { motion } from "motion/react";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
  The one empty state. Nothing here yet, shown as a blank piece of canvas: a
  dotted grid that fades out at the edges, the thing that will live here as a
  small outlined object resting on it, then what goes here and how to start.

  - size "page": a main pane or whole page with nothing in it.
  - size "section": a section inside a page (a block, a list on Home, a
    settings list), shorter and quieter.
  - size "inline": a popover, picker or tight column: no canvas, just words.
*/
export function Empty({
  icon: Icon,
  title,
  children,
  action,
  size = "section",
  className,
}: {
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  title: React.ReactNode;
  /** One or two plain sentences: what shows up here, and how it gets here. */
  children?: React.ReactNode;
  /** A button or link that starts the first one. */
  action?: React.ReactNode;
  size?: "page" | "section" | "inline";
  className?: string;
}) {
  if (size === "inline") {
    return (
      <div className={cn("flex flex-col items-center gap-1 px-3 py-6 text-center", className)}>
        {Icon && <Icon size={16} className="mb-1 text-ghost" />}
        <p className="text-[13px] font-medium text-ink-2">{title}</p>
        {children && <p className="max-w-[260px] text-pretty text-[12px] text-faint">{children}</p>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    );
  }
  const page = size === "page";
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springSoft}
      className={cn("relative isolate flex flex-col items-center justify-center text-center", page ? "min-h-[320px] gap-2 px-6 py-16" : "min-h-[180px] gap-1.5 px-4 py-10", className)}
    >
      <span aria-hidden className="empty-canvas absolute inset-0 -z-10" />
      {Icon && (
        <motion.span
          aria-hidden
          initial={{ scale: 0.9, rotate: -6 }}
          animate={{ scale: 1, rotate: -3 }}
          transition={{ ...springSoft, delay: 0.05 }}
          className={cn("mb-2 flex items-center justify-center rounded-[14px] bg-bg text-muted ring-[6px] ring-bg", page ? "size-12" : "size-10")}
        >
          <span className={cn("flex items-center justify-center rounded-[12px] bg-hover-soft", page ? "size-12" : "size-10")}>
            <Icon size={page ? 20 : 17} />
          </span>
        </motion.span>
      )}
      <p className={cn("text-balance font-semibold text-ink", page ? "text-[15px] tracking-[-0.01em]" : "text-[13px]")}>{title}</p>
      {children && <p className={cn("text-pretty text-muted", page ? "max-w-[380px] text-[13px]" : "max-w-[340px] text-[12px]")}>{children}</p>}
      {action && <div className="mt-3 flex items-center gap-2">{action}</div>}
    </motion.div>
  );
}
