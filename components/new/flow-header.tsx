"use client";

import Link from "next/link";
import { useWorkspaceName } from "@/hooks/api/use-workspace";
import { X } from "@/components/ui/icons";

type Crumb = { label: string; href?: string };

/** Header for the full-screen new-project flow. Every crumb except the current one is a link. */
export function FlowHeader({ crumbs, closeHref = "/home" }: { crumbs: Crumb[]; closeHref?: string }) {
  const workspace = useWorkspaceName();
  return (
    <header className="flex h-12 items-center gap-1.5 px-3 sm:px-5">
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap text-muted">
        <Link href="/home" className="flex items-center gap-2 rounded-sm font-semibold text-ink transition-opacity hover:opacity-70">
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M12 3c6.5 0 9 2.5 9 9s-2.5 9-9 9-9-2.5-9-9 2.5-9 9-9z" />
          </svg>
          <span className="hidden sm:inline">{workspace || "Squircle"}</span>
        </Link>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <span key={c.label} className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden>/</span>
              {c.href && !last ? (
                <Link href={c.href} className="rounded-sm transition-colors hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={last ? "truncate font-medium text-ink" : "truncate"}>
                  {c.label}
                </span>
              )}
            </span>
          );
        })}
      </nav>
      <Link href={closeHref} aria-label="Close" className="inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover">
        <X size={16} />
      </Link>
    </header>
  );
}
