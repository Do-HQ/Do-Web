"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Bell, BookOpen, CaretUpDown, CreditCard, Gear, Plugs, User, UsersThree, type Icon } from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { PageBar } from "@/components/ui/page";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useIsGuest } from "@/hooks/api/use-workspace";

type NavIcon = Icon | ((p: { size?: number; className?: string }) => React.ReactNode);

export const SECTIONS: { slug: string; label: string; group: "You" | "Workspace"; icon: NavIcon }[] = [
  { slug: "profile", label: "Profile", group: "You", icon: User },
  { slug: "notifications", label: "Notifications", group: "You", icon: Bell },
  { slug: "workspace", label: "General", group: "Workspace", icon: Gear },
  { slug: "members", label: "Members", group: "Workspace", icon: UsersThree },
  { slug: "knowledge", label: "Knowledge", group: "Workspace", icon: BookOpen },
  { slug: "agents", label: "Agents and approvals", group: "Workspace", icon: AgentGlyph },
  { slug: "connections", label: "Connections", group: "Workspace", icon: Plugs },
  { slug: "plan", label: "Plan and usage", group: "Workspace", icon: CreditCard },
];
const GROUPS = ["You", "Workspace"] as const;

function NavGlyph({ icon: I, className }: { icon: NavIcon; className?: string }) {
  return <I size={16} className={cn("shrink-0", className)} />;
}

/** Settings frame: breadcrumb bar, a grouped section nav (a picker on phones), and the content column. */
export function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Guests only have their own settings.
  const groups = useIsGuest() ? (["You"] as const) : GROUPS;
  const active = SECTIONS.find((s) => pathname.startsWith(`/settings/${s.slug}`)) ?? SECTIONS[0]!;

  return (
    <>
      <PageBar crumbs={[{ label: "Settings", href: "/settings" }, { label: active.label }]} />
      {/* Laid out by the space it actually has (the app sidebar and chat take some), not the window's width:
          the section list sits beside the content only when both have room. */}
      <div className="@container px-4 pb-28 pt-4 sm:px-6 sm:pt-8 md:px-10 lg:px-16">
        <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8 @[860px]:flex-row @[860px]:gap-12 @[1000px]:gap-16">
          <PhonePicker active={active} groups={groups} />

          <nav aria-label="Settings" className="hidden w-[208px] shrink-0 @[860px]:block">
            <div className="sticky top-6 flex flex-col gap-6">
              {groups.map((group) => (
                <div key={group} className="flex flex-col gap-px">
                  <span className="truncate px-2.5 pb-1.5 text-[12px] font-medium text-faint">{group}</span>
                  {SECTIONS.filter((s) => s.group === group).map((s) => {
                    const on = s.slug === active.slug;
                    return (
                      <Link
                        key={s.slug}
                        href={`/settings/${s.slug}`}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "group relative flex h-8 items-center gap-2.5 rounded-[8px] px-2.5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
                          on ? "text-ink" : "text-muted hover:text-ink-2",
                        )}
                      >
                        {on ? (
                          <motion.span layoutId="settings-nav-active" transition={springLayout} className="absolute inset-0 rounded-[8px] bg-selected" />
                        ) : (
                          <span className="absolute inset-0 rounded-[8px] bg-hover opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                        <NavGlyph icon={s.icon} className={cn("relative transition-colors", on ? "text-ink-2" : "text-faint group-hover:text-muted")} />
                        <span className="relative truncate">{s.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </nav>

          <main className="@container min-w-0 max-w-[720px] flex-1">{children}</main>
        </div>
      </div>
    </>
  );
}

/** Phones: one clear picker that names where you are and opens the full grouped list. */
function PhonePicker({ active, groups }: { active: (typeof SECTIONS)[number]; groups: readonly (typeof GROUPS)[number][] }) {
  const router = useRouter();
  return (
    <div className="@[860px]:hidden">
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label={`Settings section: ${active.label}`}
            className="flex h-11 w-full items-center gap-3 rounded-[12px] bg-hover-soft px-3.5 text-left transition-colors active:bg-hover data-[state=open]:bg-hover"
          >
            <NavGlyph icon={active.icon} className="text-muted" />
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="truncate font-medium text-ink">{active.label}</span>
              <span className="truncate text-[12px] text-faint">{active.group}</span>
            </span>
            <CaretUpDown size={14} className="text-faint" />
          </button>
        </MenuTrigger>
        <MenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
          {groups.map((group, gi) => (
            <MenuGroup key={group}>
              {gi > 0 && <MenuSeparator />}
              <MenuLabel>{group}</MenuLabel>
              {SECTIONS.filter((s) => s.group === group).map((s) => (
                <MenuItem key={s.slug} checked={s.slug === active.slug} icon={<NavGlyph icon={s.icon} />} className="h-10" onSelect={() => router.push(`/settings/${s.slug}`)}>
                  {s.label}
                </MenuItem>
              ))}
            </MenuGroup>
          ))}
        </MenuContent>
      </Menu>
    </div>
  );
}
