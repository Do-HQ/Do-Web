import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/marketing/logo";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { requireSiteAdmin } from "@/lib/server/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

const link = "rounded-md px-2.5 py-2 text-[13px] text-muted outline-none transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:bg-hover";

/** The site admin pages. Only the people in SITE_ADMINS get past the first line. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireSiteAdmin();
  return (
    <div className="flex min-h-svh flex-col bg-bg">
      <header className={cn(SITE_COLUMN, "flex items-center justify-between gap-3 pt-4")}>
        <span className="flex items-center gap-2">
          <BrandLogo className="-ml-2" />
          <span className="rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-medium text-muted">Admin</span>
        </span>
        <nav aria-label="Admin" className="-mr-2.5 flex items-center gap-0.5">
          <Link href="/admin/blog" className={link}>
            Posts
          </Link>
          <Link href="/blog" className={link}>
            View the blog
          </Link>
          <Link href="/home" className={link}>
            Back to Squircle
          </Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
