"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CaretDown,
  Check,
  CreditCard,
  UsersThree,
} from "@/components/ui/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ArrowRight } from "@/components/ui/icons";

const LINKS = [
  {
    href: "/pricing",
    icon: CreditCard,
    label: "Pricing",
    hint: "Plans and what each includes",
  },
  {
    href: "/blog",
    icon: BookOpen,
    label: "Blog",
    hint: "How teams work with agents",
  },
  {
    href: "/about",
    icon: UsersThree,
    label: "Team",
    hint: "Who makes Squircle, and why",
  },
];

const row =
  "group flex items-center gap-3 rounded-[10px] p-1.5 pr-2.5 outline-none transition-colors duration-150 hover:bg-float-item focus-visible:bg-float-item";

/**
 * The public pages' links, behind one button so the header stays a logo and a
 * word. The button names the page you're on (or inside, for a blog post), and
 * says "Menu" on the homepage. The menu lists the pages, then the way in.
 */
export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const on = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const here = LINKS.find((l) => on(l.href));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={here ? `${here.label}. Open the menu` : "Open the menu"}
        className="-mr-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg pl-3 pr-2.5 text-[13px] text-ink-2 outline-none transition-[background-color,color,scale] duration-150 hover:bg-hover hover:text-ink focus-visible:bg-hover active:scale-[0.96] data-[state=open]:bg-hover data-[state=open]:text-ink"
      >
        {here?.label ?? "Menu"}
        <CaretDown
          size={11}
          className={cn(
            "text-faint transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[264px]">
        <nav aria-label="Site" className="flex flex-col gap-0.5">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={on(l.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={row}
            >
              <span
                aria-hidden
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-float-item text-ink-2 transition-colors duration-150 group-hover:bg-bg group-focus-visible:bg-bg"
              >
                <l.icon size={16} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] font-medium text-ink">
                  {l.label}
                </span>
                <span className="text-[12px] text-muted">{l.hint}</span>
              </span>
              {on(l.href) && (
                <Check size={13} className="shrink-0 text-accent-ink" />
              )}
            </Link>
          ))}
          {/* Signed-in visitors are sent on to the app from the sign-in page. */}
          <div className="mt-2.5 grid grid-cols-1 gap-1">
            <Link
              href="/sign-in"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-float-item text-[13px] font-medium text-ink outline-none transition-[background-color,scale] duration-150 hover:bg-hover focus-visible:bg-hover active:scale-[0.96]"
            >
              Log in
            </Link>
            <Link
              href="/sign-up"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-accent-soft text-[13px] font-medium text-accent-ink outline-none transition-[background-color,scale] duration-150 hover:bg-accent-soft-hover focus-visible:bg-accent-soft-hover active:scale-[0.96] gap-1"
            >
              <span>Start free</span>
              <ArrowRight size={14} className="mr-1.5" />
            </Link>
          </div>
        </nav>
      </PopoverContent>
    </Popover>
  );
}
