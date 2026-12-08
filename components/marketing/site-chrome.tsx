import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./logo";
import { SiteNav } from "./site-nav";

/**
 * The one column every public page sits in: the header, the page and the
 * footer share its left and right edges.
 */
export const SITE_COLUMN = "mx-auto w-full max-w-[1040px] px-4 sm:px-6";

/** Logo on the left, the pages on the right. The same on every public page. */
export function SiteHeader() {
  return (
    <header className={cn(SITE_COLUMN, "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4")}>
      <BrandLogo className="-ml-2" />
      <SiteNav />
    </header>
  );
}

const legal = "rounded-md px-2.5 py-2 transition-colors duration-150 hover:bg-hover hover:text-ink";

/** Page links live in the header only; the footer keeps the legal pages. */
export function SiteFooter() {
  return (
    <footer className={cn(SITE_COLUMN, "flex flex-wrap items-center justify-between gap-2 pb-5 pt-3 text-[12px] text-muted")}>
      <span>© {new Date().getFullYear()} Squircle</span>
      <nav aria-label="Legal" className="-mr-2.5 flex flex-wrap gap-0.5">
        <Link href="/terms" className={legal}>
          Terms
        </Link>
        <Link href="/privacy" className={legal}>
          Privacy
        </Link>
      </nav>
    </footer>
  );
}
