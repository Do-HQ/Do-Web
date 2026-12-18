"use client";

import { useIsGuest, useMe, useWorkspaceName } from "@/hooks/api/use-workspace";
import { useAccount, useSignOut, useSwitchWorkspace } from "@/hooks/api/use-auth";
import { NewWorkspaceDialog } from "@/components/shell/new-workspace";
import { InboxBell } from "@/components/inbox/inbox-bell";
import { ProjectMark } from "@/components/ui/project-dot";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import {
  CalendarBlank,
  Squiggle,
  UsersThree,
  CaretDown,
  CaretUpDown,
  Gear,
  House,
  List,
  MagnifyingGlass,
  Monitor,
  Moon,
  Plus,
  SidebarSimple,
  SignOut,
  Sun,
  Tray,
  User,
} from "@/components/ui/icons";
import { AgentGlyph, LiveDot, PersonAvatar } from "@/components/ui/identity";
import { Kbd } from "@/components/ui/kbd";
import { Sheet } from "@/components/ui/dialog";
import { Tip } from "@/components/ui/tooltip";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { useProjects } from "@/hooks/api/use-projects";
import { useWorkingCount } from "@/hooks/api/use-agents";
import { useOpenDecisionCount } from "@/hooks/api/use-decisions";
import { useUi } from "@/lib/ui-store";
import { springLayout, springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";

const WIDE = 248;
const RAIL = 60;

function SquircleLogo() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="shrink-0">
      <path d="M12 3c6.5 0 9 2.5 9 9s-2.5 9-9 9-9-2.5-9-9 2.5-9 9-9z" />
    </svg>
  );
}

/** A label that fades out when the rail collapses. */
function Label({ collapsed, children, className }: { collapsed: boolean; children: React.ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {!collapsed && (
        <motion.span
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -4, transition: { duration: 0.1 } }}
          transition={{ duration: 0.18 }}
          className={cn("min-w-0 truncate", className)}
        >
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function NavItem({
  href,
  active,
  icon,
  label,
  trailing,
  layoutGroup,
  collapsed,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  trailing?: React.ReactNode;
  layoutGroup: string;
  collapsed: boolean;
}) {
  const link = (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "relative flex h-8 items-center gap-2.5 rounded-[8px] px-2.5 font-medium transition-colors duration-150",
        active ? "text-ink" : "text-ink-2 hover:bg-hover",
      )}
    >
      {active && <motion.span layoutId={`${layoutGroup}-active`} transition={springLayout} className="absolute inset-0 rounded-[8px] bg-selected" />}
      <span className="relative z-10 inline-flex w-4 shrink-0 justify-center">{icon}</span>
      <Label collapsed={collapsed} className="relative z-10 flex-1">
        {label}
      </Label>
      {trailing && !collapsed && <span className="relative z-10">{trailing}</span>}
    </Link>
  );
  return collapsed ? (
    <Tip label={label} side="right">
      {link}
    </Tip>
  ) : (
    link
  );
}

function WorkspaceMenu({ collapsed }: { collapsed: boolean }) {
  const workspaces = useAccount().data?.workspaces;
  const current = useMe().data?.workspaceId;
  const switchTo = useSwitchWorkspace();
  const name = workspaces?.find((w) => w.id === current)?.name ?? workspaces?.[0]?.name ?? "Workspace";
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  return (
    <>
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label="Workspace menu"
          className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-[8px] px-2.5 text-left font-semibold transition-colors hover:bg-hover"
        >
          <SquircleLogo />
          <Label collapsed={collapsed} className="flex-1">
            {name}
          </Label>
          {!collapsed && <CaretUpDown size={13} className="shrink-0 text-faint" />}
        </button>
      </MenuTrigger>
      <MenuContent className="w-[240px]">
        <MenuLabel>Workspaces</MenuLabel>
        {(workspaces ?? []).map((w) => (
          <MenuItem
            key={w.id}
            checked={w.id === current}
            hint={w.role === "admin" ? "admin" : undefined}
            onSelect={() => w.id !== current && switchTo.mutate(w.id)}
          >
            {w.name}
          </MenuItem>
        ))}
        <MenuItem icon={<Plus size={14} />} onSelect={() => setCreating(true)}>
          New workspace
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Gear size={14} />} onSelect={() => router.push("/settings/workspace")}>
          Workspace settings
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>Appearance</MenuLabel>
        <MenuItem icon={<Sun size={14} />} checked={theme === "light"} onSelect={() => setTheme("light")}>
          Light
        </MenuItem>
        <MenuItem icon={<Moon size={14} />} checked={theme === "dark"} onSelect={() => setTheme("dark")}>
          Dark
        </MenuItem>
        <MenuItem icon={<Monitor size={14} />} checked={theme === "system"} onSelect={() => setTheme("system")}>
          Match system
        </MenuItem>
      </MenuContent>
    </Menu>
    <NewWorkspaceDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function ProfileMenu({ collapsed }: { collapsed: boolean }) {
  const me = useMe().data?.user;
  const name = me?.name || "You";
  const email = me?.email ?? "";
  const router = useRouter();
  const signOut = useSignOut();
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label="Your profile"
          className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-[8px] px-2 text-left transition-colors hover:bg-hover"
        >
          <PersonAvatar user={me ?? { name }} size={24} />
          <Label collapsed={collapsed} className="flex flex-1 flex-col leading-tight">
            <span className="truncate font-medium">{name}</span>
            <span className="truncate text-[11px] text-faint">{email}</span>
          </Label>
        </button>
      </MenuTrigger>
      <MenuContent side="top" align="start" className="w-[240px]">
        <MenuItem icon={<User size={14} />} onSelect={() => router.push("/settings/profile")}>
          Profile
        </MenuItem>
        <MenuItem icon={<Gear size={14} />} onSelect={() => router.push("/settings")}>
          Settings
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<SignOut size={14} />} onSelect={() => signOut.mutate()}>
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

/** How many projects show before "Show more". */
const PROJECTS_SHOWN = 4;

/**
 * The sidebar's projects: the first four, then "Show N more" to open the rest.
 * The project you're in always shows, even when it's past the first four.
 * Open or closed is remembered on this device (lib/ui-store).
 */
function SidebarProjects({
  projects,
  collapsed,
  layoutGroup,
  is,
}: {
  projects: { id: string; name: string }[];
  collapsed: boolean;
  layoutGroup: string;
  is: (p: string) => boolean;
}) {
  const open = useUi((s) => s.projectsOpen);
  const setOpen = useUi((s) => s.setProjectsOpen);
  const toggle = () => setOpen(!open);

  const first = projects.slice(0, PROJECTS_SHOWN);
  const rest = projects.slice(PROJECTS_SHOWN);
  // When closed, the current project stays visible even if it's further down the list.
  const current = rest.find((p) => is(`/p/${p.id}`));
  const item = (p: { id: string; name: string }) => (
    <NavItem
      collapsed={collapsed}
      layoutGroup={layoutGroup}
      key={p.id}
      href={`/p/${p.id}`}
      active={is(`/p/${p.id}`)}
      icon={<ProjectMark projectId={p.id} />}
      label={p.name}
    />
  );
  const more = rest.length - (current ? 1 : 0);

  const button = rest.length > 0 && (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-label={collapsed ? (open ? "Show fewer projects" : `Show ${more} more projects`) : undefined}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-[8px] px-2.5 text-left text-muted transition-colors duration-150 hover:bg-hover hover:text-ink",
        collapsed && "justify-center",
      )}
    >
      <span className="inline-flex w-4 shrink-0 justify-center">
        <CaretDown size={13} className={cn("transition-transform duration-200", open && "rotate-180")} />
      </span>
      <Label collapsed={collapsed} className="flex-1">
        {open ? "Show less" : `Show ${more} more`}
      </Label>
    </button>
  );

  return (
    <>
      {first.map(item)}
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="rest"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={springSoft}
            className="flex flex-col gap-px overflow-hidden"
          >
            {rest.map(item)}
          </motion.div>
        ) : (
          current && item(current)
        )}
      </AnimatePresence>
      {button && (collapsed ? <Tip label={open ? "Show less" : `Show ${more} more`} side="right">{button}</Tip> : button)}
    </>
  );
}

/** Sidebar contents, shared by the desktop rail and the mobile drawer. */
/**
 * Squiggle, your own notes, sits beside search rather than in the list: find
 * something or write something, from anywhere. ⌘J opens a quick note.
 */
function SquiggleButton({ active, side = "bottom" }: { active: boolean; side?: "bottom" | "right" }) {
  return (
    <Tip label="Squiggle  ·  ⌘J for a quick note" side={side}>
      <Link
        href="/squiggle"
        aria-label="Squiggle, your notes"
        aria-current={active ? "page" : undefined}
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] transition-colors hover:bg-selected hover:text-ink",
          active ? "bg-selected text-ink" : "bg-hover text-muted",
        )}
      >
        <Squiggle size={17} />
      </Link>
    </Tip>
  );
}

export function SidebarContent({ layoutGroup = "sidebar", collapsed = false, onToggle }: { layoutGroup?: string; collapsed?: boolean; onToggle?: () => void }) {
  const pathname = usePathname();
  const is = (p: string) => (p === "/" ? pathname === "/" : pathname.startsWith(p));
  const needs = useOpenDecisionCount();
  const { projects } = useProjects();
  const working = useWorkingCount();
  const openPalette = useUi((s) => s.setPalette);
  // Guests see only their shared projects: no team pages.
  const guest = useIsGuest();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1">
        {!collapsed && <WorkspaceMenu collapsed={collapsed} />}
        {!collapsed && <InboxBell />}
        {onToggle && (
          <Tip label={collapsed ? "Expand sidebar  ⌘\\" : "Collapse sidebar  ⌘\\"} side="right">
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-hover hover:text-ink", collapsed && "mx-auto")}
            >
              <SidebarSimple size={17} />
            </button>
          </Tip>
        )}
      </div>

      {collapsed && (
        <div className="mt-1 flex flex-col items-center">
          <InboxBell />
          <SquiggleButton active={is("/squiggle")} side="right" />
        </div>
      )}
      {collapsed ? (
        <Tip label="Search or ask  ⌘K" side="right">
          <button type="button" onClick={() => openPalette(true)} aria-label="Search or ask" className="mb-2 mt-1 flex h-8 items-center justify-center rounded-[8px] bg-hover text-muted transition-colors hover:bg-selected">
            <MagnifyingGlass size={15} />
          </button>
        </Tip>
      ) : (
        <div className="mb-2 mt-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => openPalette(true)}
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-[8px] bg-hover px-2.5 text-left text-muted transition-colors hover:bg-selected"
          >
            <MagnifyingGlass size={14} />
            <span className="flex-1 truncate">Search or ask</span>
            <Kbd>⌘K</Kbd>
          </button>
          <SquiggleButton active={is("/squiggle")} />
        </div>
      )}

      <div className="flex flex-col gap-px">
        <NavItem collapsed={collapsed} layoutGroup={layoutGroup} href="/home" active={is("/home")} icon={<House size={16} />} label="Home" />
        {!guest && (
          <>
        <NavItem
          collapsed={collapsed}
          layoutGroup={layoutGroup}
          href="/needs"
          active={is("/needs")}
          icon={
            <span className="relative">
              <Tray size={16} />
              {collapsed && needs > 0 && <span className="absolute -right-1 -top-0.5 size-1.5 rounded-full bg-accent" />}
            </span>
          }
          label="Needs you"
          trailing={
            needs > 0 ? (
              <motion.span key={needs} initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} className="inline-block text-[11px] tabular-nums text-accent-ink">
                {needs}
              </motion.span>
            ) : null
          }
        />
        <NavItem collapsed={collapsed} layoutGroup={layoutGroup} href="/calendar" active={is("/calendar")} icon={<CalendarBlank size={16} />} label="Calendar" />
          </>
        )}
      </div>

      {/* Who does the work: your agents and your people. */}
      {!guest && (
        <>
          {collapsed ? (
            <span className="mx-auto my-3 h-px w-5 bg-rule" aria-hidden />
          ) : (
            <span className="mt-4 flex h-7 items-center px-2.5 text-[12px] text-muted">Workspace</span>
          )}
          <div className="flex flex-col gap-px">
            <NavItem
              collapsed={collapsed}
              layoutGroup={layoutGroup}
              href="/agents"
              active={is("/agents")}
              icon={<AgentGlyph size={16} />}
              label="Agents"
              trailing={
                working > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                    <LiveDot className="size-1.5" />
                    {working} working
                  </span>
                ) : undefined
              }
            />
            <NavItem collapsed={collapsed} layoutGroup={layoutGroup} href="/team" active={is("/team")} icon={<UsersThree size={16} />} label="Team" />
          </div>
        </>
      )}

      {collapsed ? (
        <span className="mx-auto my-3 h-px w-5 bg-rule" aria-hidden />
      ) : (
        <Link href="/projects" className="mt-4 flex h-7 items-center rounded-md px-2.5 text-[12px] text-muted transition-colors hover:text-ink">
          Projects
        </Link>
      )}
      <div className="flex flex-col gap-px">
        <SidebarProjects projects={projects} collapsed={collapsed} layoutGroup={layoutGroup} is={is} />
        {!guest && <NavItem collapsed={collapsed} layoutGroup={layoutGroup} href="/new" active={false} icon={<Plus size={14} className="text-muted" />} label="New project" />}
      </div>

      <div className="mt-auto flex flex-col gap-px pt-4">
        <NavItem collapsed={collapsed} layoutGroup={layoutGroup} href="/settings" active={is("/settings")} icon={<Gear size={16} />} label="Settings" />
        <ProfileMenu collapsed={collapsed} />
      </div>
    </div>
  );
}

export function Sidebar() {
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const setCollapsed = useUi((s) => s.setSidebarCollapsed);
  const hydrate = useUi((s) => s.hydrateSidebar);
  // Restore the saved state before first paint, and don't animate that first change.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    hydrate();
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [hydrate]);
  // ⌘\ / Ctrl+\ toggles the sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "\\" || e.code === "Backslash")) {
        e.preventDefault();
        setCollapsed(!useUi.getState().sidebarCollapsed);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCollapsed]);

  return (
    <motion.nav
      aria-label="Workspace"
      initial={false}
      animate={{ width: collapsed ? RAIL : WIDE }}
      transition={ready ? springSoft : { duration: 0 }}
      className="workspace-accent sticky top-0 hidden h-svh shrink-0 overflow-y-auto overflow-x-hidden bg-sidebar px-2.5 py-3 md:block"
    >
      <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
    </motion.nav>
  );
}

/** Phone/tablet: a slim top bar with a menu button that opens the sidebar as a drawer. */
export function MobileTopBar() {
  const open = useUi((s) => s.navOpen);
  const setOpen = useUi((s) => s.setNav);
  const openPalette = useUi((s) => s.setPalette);
  const workspace = useWorkspaceName() || "Squircle";
  const pathname = usePathname();

  // Close the drawer after navigating.
  useEffect(() => setOpen(false), [pathname, setOpen]);

  return (
    <>
      <div className="sticky top-0 z-30 flex h-12 items-center gap-1 bg-bg/90 px-2 backdrop-blur md:hidden">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="inline-flex size-10 items-center justify-center rounded-lg text-ink-2 active:bg-hover">
          <List size={20} />
        </button>
        <span className="flex-1 truncate font-semibold">{workspace}</span>
        <InboxBell align="end" className="size-10" />
        <button type="button" aria-label="Search or ask" onClick={() => openPalette(true)} className="inline-flex size-10 items-center justify-center rounded-lg text-ink-2 active:bg-hover">
          <MagnifyingGlass size={19} />
        </button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} side="left" title="Navigation" className="workspace-accent bg-sidebar">
        <nav aria-label="Workspace" className="h-full px-2.5 py-3">
          <SidebarContent layoutGroup="drawer" />
        </nav>
      </Sheet>
    </>
  );
}
