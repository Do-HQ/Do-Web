"use client";

import { ProjectDot } from "@/components/ui/project-dot";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useTheme } from "next-themes";
import { useHotkeys } from "react-hotkeys-hook";
import { toast } from "sonner";
import { House, Moon, Plus, Sun, Tray } from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";
import { useUi } from "@/lib/ui-store";
import { useProjects } from "@/hooks/api/use-projects";
import { Modal } from "@/components/ui/dialog";

const ASK = "__ask__";

/** ⌘K anywhere: jump to a page or project, run an action, or ask an agent. */
export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPalette);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  // Only when opened: the palette is on every page, including sign-in and onboarding.
  const { projects } = useProjects({ enabled: open });
  const [q, setQ] = useState("");

  useHotkeys("mod+k", (e) => {
    e.preventDefault();
    setOpen(!useUi.getState().paletteOpen);
  }, { enableOnFormTags: true, enableOnContentEditable: true });

  const run = (fn: () => void) => {
    setOpen(false);
    setQ("");
    fn();
  };

  const item = "flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-ink outline-none transition-colors data-[selected=true]:bg-hover";
  const group = "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:text-muted";

  return (
    <Modal open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQ(""); }} title="Search or ask" hideTitle className="sm:top-[14vh] sm:w-[min(560px,calc(100vw-32px))] sm:p-2">
      <Command
        label="Command menu"
        loop
        filter={(value, search, keywords) => {
          if (value === ASK) return 0.0001;
          const hay = [value, ...(keywords ?? [])].join(" ").toLowerCase();
          return hay.includes(search.toLowerCase()) ? 1 : 0;
        }}
      >
        <Command.Input
          autoFocus
          value={q}
          onValueChange={setQ}
          placeholder="Search pages and projects, or ask an agent…"
          className="h-11 w-full rounded-[10px] bg-hover-soft px-3 text-[14px] text-ink outline-none"
        />
        <Command.List className="mt-1 max-h-[min(420px,60svh)] overflow-y-auto pb-1">
          <Command.Group heading="Go to" className={group}>
            <Command.Item className={item} value="Home" onSelect={() => run(() => router.push("/home"))}>
              <House size={16} className="text-muted" /> Home
            </Command.Item>
            <Command.Item className={item} value="Needs you" keywords={["inbox", "decisions", "approvals"]} onSelect={() => run(() => router.push("/needs"))}>
              <Tray size={16} className="text-muted" /> Needs you
            </Command.Item>
            <Command.Item className={item} value="Agents" keywords={["ai", "bots"]} onSelect={() => run(() => router.push("/agents"))}>
              <AgentGlyph size={16} className="text-muted" /> Agents
            </Command.Item>
          </Command.Group>
          <Command.Group heading="Projects" className={group}>
            {projects.map((p) => (
              <Command.Item key={p.id} className={item} value={p.name} onSelect={() => run(() => router.push(`/p/${p.id}`))}>
                <ProjectDot projectId={p.id} className="mx-[3px] size-2.5 rounded-[3px]" /> {p.name}
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Actions" className={group}>
            <Command.Item className={item} value="New project" keywords={["create", "start"]} onSelect={() => run(() => router.push("/new"))}>
              <Plus size={16} className="text-muted" /> New project
            </Command.Item>
            <Command.Item
              className={item}
              value={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              keywords={["theme", "dark", "light"]}
              onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
            >
              {resolvedTheme === "dark" ? <Sun size={16} className="text-muted" /> : <Moon size={16} className="text-muted" />}
              {resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            </Command.Item>
          </Command.Group>
          <Command.Item
            className={`${item} mt-1 text-accent-ink`}
            value={ASK}
            onSelect={() => run(() => toast.info(q.trim() ? `Squircle is on it: “${q.trim()}”` : "Type what you need and Squircle will pick it up"))}
          >
            {q.trim() ? `Ask Squircle: “${q.trim()}”` : "Ask Squircle anything"}
          </Command.Item>
        </Command.List>
      </Command>
    </Modal>
  );
}
