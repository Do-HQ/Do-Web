import Link from "next/link";
import { cn } from "@/lib/utils";

/*
  One layout and one type scale for every screen, taken from the project page:
  - Page title 28/32px semibold, lead 15px muted.
  - Section title 15px semibold. Body 13px. Meta 12px. Mono labels 11px.
  - Detail titles (panes, sheets) 20px.
  - Content column max 1040px, page gutters 16 / 24 / 64px.
*/

export const PAGE_GUTTER = "px-4 sm:px-6 md:px-16";
export const PAGE_WIDTH = "mx-auto w-full max-w-[1040px]";

export const type = {
  title:
    "text-[18px] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[18px]",
  lead: "text-xs leading-relaxed text-muted font-medium",
  section: "text-[15px] font-semibold tracking-[-0.01em] ",
  detail: "text-[16px] font-semibold leading-[1.25] tracking-[-0.02em]",
  label: "text-[12px] text-faint",
};

export type Crumb = { label: string; href?: string };

/** The 48px bar above every page, like the project page header. Every crumb with an href is a link. */
export function PageBar({
  crumbs,
  children,
  className,
}: {
  crumbs: Crumb[];
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "hidden h-12 items-center gap-1.5 pl-6 pr-4 md:flex",
        className,
      )}
    >
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap text-muted"
      >
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <span
              key={`${c.label}-${i}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {c.href && !last ? (
                <Link
                  href={c.href}
                  className="rounded-sm transition-colors hover:text-ink"
                >
                  {c.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={cn("truncate", last && "font-medium text-ink")}
                >
                  {c.label}
                </span>
              )}
              {!last && <span aria-hidden>/</span>}
            </span>
          );
        })}
      </nav>
      {children}
    </header>
  );
}

/** Page column: same gutters and max width as the project page. */
export function PageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(PAGE_GUTTER, "pb-24 pt-6 sm:pt-9")}>
      <div className={cn(PAGE_WIDTH, className)}>{children}</div>
    </div>
  );
}

export function PageHeader({
  title,
  lead,
  eyebrow,
  className,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  eyebrow?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {eyebrow && <div className="text-faint">{eyebrow}</div>}
      <h1 className={type.title}>{title}</h1>
      {lead && <div className={type.lead}>{lead}</div>}
    </div>
  );
}
