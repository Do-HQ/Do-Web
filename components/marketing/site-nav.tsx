"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "Team" },
];

const link = "relative rounded-md px-2.5 py-2 text-[13px] transition-colors duration-150";

/**
 * The public pages' links. The page you're on (or inside, for a blog post)
 * sits on a soft fill, the same mark the app's sidebar uses for selection.
 * The fill glides to the next link when you change page. Every link keeps one
 * weight, so nothing shifts sideways when the mark moves.
 */
export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Site" className="-mr-2.5 flex flex-wrap items-center gap-0.5">
      {LINKS.map((l) => {
        const here = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link key={l.href} href={l.href} aria-current={here ? "page" : undefined} className={cn(link, here ? "text-ink" : "text-muted hover:text-ink")}>
            {here && <motion.span layoutId="site-nav-here" transition={springLayout} aria-hidden className="absolute inset-x-0 inset-y-1 rounded-md bg-hover" />}
            <span className="relative">{l.label}</span>
          </Link>
        );
      })}
      {/* Signed-in visitors are sent on to the app from the sign-in page. */}
      <Link href="/sign-in" className={cn(link, "ml-2 text-muted hover:bg-hover hover:text-ink")}>
        Log in
      </Link>
    </nav>
  );
}
