"use client";

import { ProjectDot } from "@/components/ui/project-dot";
import { useDeferredValue, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useTheme } from "next-themes";
import { useHotkeys } from "react-hotkeys-hook";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarBlank,
  ChatCircle,
  CreditCard,
  Gear,
  House,
  ListBullets,
  Moon,
  Plugs,
  Plus,
  SidebarSimple,
  Squiggle,
  StickyNote,
  Sun,
  TaskCard,
  Tray,
  User,
  UserPlus,
  UsersThree,
} from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";
import { Kbd } from "@/components/ui/kbd";
import { useUi } from "@/lib/ui-store";
import { useQuickJot } from "@/lib/quick-jot";
import { qk } from "@/lib/query-client";
import { useProjects } from "@/hooks/api/use-projects";
import { noteKeys } from "@/hooks/api/use-notes";
import { chatService, noteService, taskLookupService, taskService } from "@/services";
import { Modal } from "@/components/ui/dialog";

/** Always offered, whatever is typed: they act on the words themselves. Shown last. */
const LOOSE = "__";

const SETTINGS = [
  { href: "/settings/profile", label: "Profile", icon: User, keywords: ["name", "photo", "avatar", "time zone"] },
  { href: "/settings/notifications", label: "Notifications", icon: Bell, keywords: ["email", "reminders", "digest", "alerts"] },
  { href: "/settings/workspace", label: "Workspace", icon: Gear, keywords: ["name", "logo", "accent"] },
  { href: "/settings/members", label: "Members", icon: UsersThree, keywords: ["people", "invite", "roles", "guests"] },
  { href: "/settings/agents", label: "Agent rules", icon: AgentGlyph, keywords: ["ask first", "permissions", "approvals"] },
  { href: "/settings/integrations", label: "Integrations", icon: Plugs, keywords: ["slack", "github", "google", "notion", "gmail"] },
  { href: "/settings/connections", label: "Connections", icon: Plugs, keywords: ["mcp", "claude", "cursor", "api"] },
  { href: "/settings/knowledge", label: "Knowledge", icon: BookOpen, keywords: ["company", "docs", "context"] },
  { href: "/settings/plan", label: "Plan and billing", icon: CreditCard, keywords: ["subscription", "upgrade", "invoice", "usage"] },
] as const;

const ITEM =
    "flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-ink outline-none transition-colors data-[selected=true]:bg-hover";

function Row({ value, keywords, onSelect, children, hint }: { value: string; keywords?: string[]; onSelect: () => void; children: ReactNode; hint?: string }) {
  return (
    <Command.Item className={ITEM} value={value} keywords={keywords} onSelect={onSelect}>
      {children}
      {hint && <Kbd className="ml-auto">{hint}</Kbd>}
    </Command.Item>
  );
}

/**
 * ⌘K anywhere: find a task, note, project, page or setting; make something new
 * (a task, note, event, project, invite); change a preference; or, in a
 * project, ask its agents in the project chat.
 */
export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPalette);
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { resolvedTheme, setTheme } = useTheme();
  const collapsed = useUi((s) => s.sidebarCollapsed);
  // Only when opened: the palette is on every page, including sign-in and onboarding.
  const { projects } = useProjects({ enabled: open });
  const [q, setQ] = useState("");
  // A second step: which project a new task goes in.
  const [page, setPage] = useState<"task-project" | null>(null);
  const text = q.trim();
  const looked = useDeferredValue(text);

  const tasks = useQuery({
    queryKey: ["palette", "tasks", looked],
    queryFn: () => taskLookupService.search(looked),
    enabled: open && looked.length >= 2,
    staleTime: 30_000,
  });
  // When task matches arrive, the first one is picked (not whatever was first before they came).
  const [picked, setPicked] = useState("");
  const [seenTasks, setSeenTasks] = useState(tasks.data);
  if (seenTasks !== tasks.data) {
    setSeenTasks(tasks.data);
    const first = tasks.data?.[0];
    if (first && text.length >= 2) setPicked(`${first.key} ${first.title}§${first.id}`);
  }
  const notes = useQuery({ queryKey: noteKeys.list, queryFn: noteService.list, enabled: open });

  // The project you're in, for "New task" and asking its agents.
  const here = pathname.match(/^\/p\/([^/?#]+)/)?.[1];
  const project = projects.find((p) => p.id === here);

  useHotkeys(
    "mod+k",
    (e) => {
      e.preventDefault();
      setOpen(!useUi.getState().paletteOpen);
    },
    { enableOnFormTags: true, enableOnContentEditable: true },
  );

  const close = () => {
    setOpen(false);
    setQ("");
    setPage(null);
  };
  const run = (fn: () => void) => {
    close();
    fn();
  };
  const go = (href: string) => run(() => router.push(href));

  const newTask = (projectId: string, title: string) =>
    run(() => {
      if (!title) return router.push(`/p/${projectId}`);
      const made = taskService.create(projectId, title);
      toast.promise(made, { loading: "Adding the task…", success: (t) => `${t.key} added`, error: (e: Error) => e.message });
      void made.then((t) => {
        qc.invalidateQueries({ queryKey: qk.project(projectId) });
        router.push(`/p/${projectId}?task=${t.id}`);
      });
    });

  const newNote = () =>
    run(() => {
      void noteService.create(text).then(
        (n) => {
          qc.invalidateQueries({ queryKey: noteKeys.list });
          router.push(`/squiggle/${n.id}`);
        },
        (e: Error) => toast.error(e.message),
      );
    });

  const ask = (projectId: string) =>
    run(() => {
      // The project page opens its chat panel.
      window.dispatchEvent(new CustomEvent("squircle:open-chat", { detail: projectId }));
      void chatService.send(projectId, text).then(
        () => qc.invalidateQueries({ queryKey: qk.chat(projectId) }),
        (e: Error) => toast.error(e.message),
      );
    });

  const item = ITEM;
  const group =
    "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:text-muted";
  const icon = "shrink-0 text-muted";
  const quote = (s: string) => (s.length > 48 ? `${s.slice(0, 47)}…` : s);


  const myNotes = (notes.data ?? []).filter((n) => n.mine);

  return (
    <Modal
      open={open}
      onOpenChange={(v) => (v ? setOpen(true) : close())}
      title="Search or ask"
      hideTitle
      className="sm:top-[14vh] sm:w-[min(580px,calc(100vw-32px))] sm:p-2"
    >
      <Command
        label="Command menu"
        loop
        value={picked}
        onValueChange={setPicked}
        filter={(value, search, keywords) => {
          if (value.startsWith(LOOSE)) return 0.0001;
          // Ids after "§" keep values unique; they aren't searched.
          const hay = [value.split("§")[0], ...(keywords ?? [])].join(" ").toLowerCase();
          return hay.includes(search.toLowerCase()) ? 1 : 0;
        }}
        onKeyDown={(e) => {
          if (page && (e.key === "Escape" || (e.key === "Backspace" && !q))) {
            e.preventDefault();
            setPage(null);
          }
        }}
      >
        <div className="flex items-center gap-1.5 rounded-[10px] bg-hover-soft pl-1">
          {page && (
            <button
              type="button"
              aria-label="Back"
              onClick={() => setPage(null)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <ArrowLeft size={14} />
            </button>
          )}
          <Command.Input
            autoFocus
            value={q}
            onValueChange={setQ}
            placeholder={page ? "Which project is it for?" : "Search tasks, notes and projects, or type a command…"}
            className="h-11 w-full bg-transparent px-2 text-[14px] text-ink outline-none"
          />
        </div>
        <Command.List className="mt-1 max-h-[min(460px,62svh)] overflow-y-auto pb-1">
          <Command.Empty className="px-3 py-6 text-center text-[13px] text-faint">
            {tasks.isFetching ? "Looking…" : "Nothing matches."}
          </Command.Empty>

          {page === "task-project" ? (
            <Command.Group heading={text ? `New task: “${quote(text)}” in…` : "New task in…"} className={group}>
              {projects.map((p) => (
                <Row key={p.id} value={`${LOOSE}${p.name}`} onSelect={() => newTask(p.id, text)}>
                  <ProjectDot projectId={p.id} className="mx-[3px] size-2.5 rounded-[3px]" /> {p.name}
                </Row>
              ))}
            </Command.Group>
          ) : (
            <>
              {text.length >= 2 && (tasks.data?.length ?? 0) > 0 && (
                <Command.Group heading="Tasks" className={group}>
                  {tasks.data!.slice(0, 8).map((t) => (
                    <Row key={t.id} value={`${t.key} ${t.title}§${t.id}`} keywords={[t.projectName]} onSelect={() => go(`/p/${t.projectId}?task=${t.id}`)}>
                      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: t.projectColor || "var(--color-faint)" }} />
                      <span className="w-14 shrink-0 text-[12px] tabular-nums text-faint">{t.key}</span>
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                      <span className="max-w-[140px] shrink-0 truncate text-[12px] text-faint">{t.projectName}</span>
                    </Row>
                  ))}
                </Command.Group>
              )}

              {text && myNotes.length > 0 && (
                <Command.Group heading="Notes" className={group}>
                  {myNotes.slice(0, 30).map((n) => (
                    <Row key={n.id} value={`${n.title || "Untitled note"}§${n.id}`} onSelect={() => go(`/squiggle/${n.id}`)}>
                      <Squiggle size={15} className={icon} />
                      <span className="truncate">{n.title || "Untitled note"}</span>
                    </Row>
                  ))}
                </Command.Group>
              )}

              <Command.Group heading="Create" className={group}>
                <Row value="New task" keywords={["add", "todo"]} onSelect={() => (project ? newTask(project.id, "") : setPage("task-project"))}>
                  <TaskCard size={15} className={icon} /> {project ? `New task in ${project.name}` : "New task"}
                </Row>
                <Row value="Quick note" keywords={["jot", "sticky", "write", "squiggle"]} hint="⌘J" onSelect={() => run(() => useQuickJot.getState().start())}>
                  <StickyNote size={15} className={icon} /> Quick note
                </Row>
                <Row value="New event" keywords={["meeting", "calendar", "schedule"]} onSelect={() => (pathname === "/calendar" ? run(() => window.dispatchEvent(new Event("squircle:new-event"))) : go("/calendar#new"))}>
                  <CalendarBlank size={15} className={icon} /> New event
                </Row>
              </Command.Group>

              <Command.Group heading="Projects" className={group}>
                {projects.map((p) => (
                  <Row key={p.id} value={`${p.name}§${p.id}`} keywords={["project"]} onSelect={() => go(`/p/${p.id}`)}>
                    <ProjectDot projectId={p.id} className="mx-[3px] size-2.5 rounded-[3px]" /> {p.name}
                  </Row>
                ))}
              </Command.Group>

              <Command.Group heading="Go to" className={group}>
                <Row value="Home" onSelect={() => go("/home")}>
                  <House size={15} className={icon} /> Home
                </Row>
                <Row value="Needs you" keywords={["decisions", "approvals", "waiting"]} onSelect={() => go("/needs")}>
                  <Tray size={15} className={icon} /> Needs you
                </Row>
                <Row value="Inbox" keywords={["notifications", "mentions"]} onSelect={() => go("/inbox")}>
                  <Bell size={15} className={icon} /> Inbox
                </Row>
                <Row value="Calendar" keywords={["schedule", "week", "meetings"]} onSelect={() => go("/calendar")}>
                  <CalendarBlank size={15} className={icon} /> Calendar
                </Row>
                <Row value="Squiggle" keywords={["notes", "jotter", "canvas", "draw"]} onSelect={() => go("/squiggle")}>
                  <Squiggle size={15} className={icon} /> Squiggle
                </Row>
                <Row value="Agents" keywords={["ai", "bots"]} onSelect={() => go("/agents")}>
                  <AgentGlyph size={15} className={icon} /> Agents
                </Row>
                <Row value="Team" keywords={["people", "members"]} onSelect={() => go("/team")}>
                  <UsersThree size={15} className={icon} /> Team
                </Row>
                <Row value="All projects" keywords={["archived"]} onSelect={() => go("/projects")}>
                  <ListBullets size={15} className={icon} /> All projects
                </Row>
                <Row value="Settings" keywords={["preferences"]} onSelect={() => go("/settings")}>
                  <Gear size={15} className={icon} /> Settings
                </Row>
              </Command.Group>

              {text && (
                <Command.Group heading="Settings" className={group}>
                  {SETTINGS.map((s) => (
                    <Row key={s.href} value={`Settings ${s.label}`} keywords={[...s.keywords]} onSelect={() => go(s.href)}>
                      <s.icon size={15} className={icon} /> <span className="text-muted">Settings</span>
                      <span aria-hidden className="text-faint">/</span> {s.label}
                    </Row>
                  ))}
                </Command.Group>
              )}

              <Command.Group heading={text ? "Make something" : "More"} className={group}>
                {text ? (
                  <>
                    <Row value={`${LOOSE}task`} onSelect={() => (project ? newTask(project.id, text) : setPage("task-project"))}>
                      <TaskCard size={15} className={icon} />
                      <span className="truncate">
                        New task: “{quote(text)}”{project && <span className="text-faint"> in {project.name}</span>}
                      </span>
                    </Row>
                    <Row value={`${LOOSE}note`} onSelect={newNote}>
                      <Squiggle size={15} className={icon} />
                      <span className="truncate">New note: “{quote(text)}”</span>
                    </Row>
                  </>
                ) : (
                  <Row value="New note" keywords={["squiggle", "canvas", "page"]} onSelect={newNote}>
                    <Squiggle size={15} className={icon} /> New note
                  </Row>
                )}
                <Row value="New project" keywords={["create", "start", "plan"]} onSelect={() => go("/new")}>
                  <Plus size={15} className={icon} /> New project
                </Row>
                <Row value="Invite a teammate" keywords={["member", "add", "people", "invite"]} onSelect={() => go("/settings/members")}>
                  <UserPlus size={15} className={icon} /> Invite a teammate
                </Row>
                <Row value="Add an agent" keywords={["new agent", "hire", "ai"]} onSelect={() => go("/agents")}>
                  <AgentGlyph size={15} className={icon} /> Add an agent
                </Row>
                <Row
                  value={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  keywords={["theme", "dark", "light", "appearance"]}
                  onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
                >
                  {resolvedTheme === "dark" ? <Sun size={15} className={icon} /> : <Moon size={15} className={icon} />}
                  {resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                </Row>
                <Row
                  value="Toggle sidebar"
                  keywords={["collapse", "expand", "hide", "show"]}
                  hint="⌘\"
                  onSelect={() => run(() => useUi.getState().setSidebarCollapsed(!collapsed))}
                >
                  <SidebarSimple size={15} className={icon} /> {collapsed ? "Expand sidebar" : "Collapse sidebar"}
                </Row>
              </Command.Group>

              {text && project && (
                <Command.Item className={`${item} mt-1 text-accent-ink`} value={`${LOOSE}ask`} onSelect={() => ask(project.id)}>
                  <ChatCircle size={15} className="shrink-0" />
                  <span className="truncate">
                    Ask in {project.name}: “{quote(text)}”
                  </span>
                </Command.Item>
              )}
            </>
          )}
        </Command.List>
      </Command>
    </Modal>
  );
}
