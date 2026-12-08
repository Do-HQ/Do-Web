import { cn } from "@/lib/utils";

/*
  Loading placeholders shaped like what's coming, so the page doesn't jump
  when it arrives. A soft fill with a slow sweep (static with reduced motion).
  Screen readers hear one "Loading" from the wrapper, not every bar.
*/

/** One placeholder block. Size it with classes: `h-4 w-32`, `size-6 rounded-full`. */
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden className={cn("skeleton block rounded-[6px]", className)} style={style} />;
}

/** The busy wrapper: announces loading once and hides the bars from assistive tech. */
export function Loading({ label = "Loading", className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

// Varied widths read as text rather than a stack of identical bars.
const WIDTHS = ["62%", "44%", "71%", "53%", "38%", "66%", "48%"];

/**
 * Rows like a list: an optional leading mark (avatar, icon, dot), a title line
 * and an optional second line, fading toward the end of the list.
 */
export function SkeletonRows({
  count = 4,
  lead = "dot",
  lines = 1,
  meta = false,
  label,
  className,
}: {
  count?: number;
  /** What sits at the start of each row. */
  lead?: "avatar" | "dot" | "icon" | "none";
  /** One title line, or a title and a line below it. */
  lines?: 1 | 2;
  /** A short value at the end of the row (a date, a count). */
  meta?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <Loading label={label} className={cn("flex flex-col", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("flex items-center gap-3 py-2", lines === 2 && "py-2.5")} style={{ opacity: Math.max(0.25, 1 - i * (0.6 / count)) }}>
          {lead === "avatar" && <Skeleton className="size-7 shrink-0 rounded-full" />}
          {lead === "icon" && <Skeleton className="size-7 shrink-0 rounded-[8px]" />}
          {lead === "dot" && <Skeleton className="size-3.5 shrink-0 rounded-full" />}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-3" style={{ width: WIDTHS[i % WIDTHS.length] }} />
            {lines === 2 && <Skeleton className="h-2.5" style={{ width: WIDTHS[(i + 3) % WIDTHS.length], maxWidth: "80%", opacity: 0.7 }} />}
          </span>
          {meta && <Skeleton className="h-2.5 w-10 shrink-0" />}
        </div>
      ))}
    </Loading>
  );
}

/** Lines of text, like a paragraph or a settings lead. */
export function SkeletonText({ lines = 3, label, className }: { lines?: number; label?: string; className?: string }) {
  return (
    <Loading label={label} className={cn("flex flex-col gap-2 py-1", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-3" style={{ width: i === lines - 1 ? "40%" : ["96%", "88%", "92%"][i % 3] }} />
      ))}
    </Loading>
  );
}

/** Settings-style rows: a label and description on the left, a control on the right. */
export function SkeletonFields({ count = 3, label, className }: { count?: number; label?: string; className?: string }) {
  return (
    <Loading label={label} className={cn("flex flex-col gap-5 py-1", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-4" style={{ opacity: 1 - i * 0.2 }}>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-3" style={{ width: WIDTHS[i % WIDTHS.length], maxWidth: 220 }} />
            <Skeleton className="h-2.5" style={{ width: WIDTHS[(i + 2) % WIDTHS.length], maxWidth: 360, opacity: 0.7 }} />
          </span>
          <Skeleton className="h-7 w-24 shrink-0 rounded-[8px]" />
        </div>
      ))}
    </Loading>
  );
}
