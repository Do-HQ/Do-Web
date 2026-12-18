"use client";

import { useProjectTasks } from "@/hooks/api/use-tasks";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Archive, Globe, Plus } from "@/components/ui/icons";
import { useArchiveProject } from "@/hooks/api/use-projects";
import {
  ProjectStoreProvider,
  useProject,
  type ProjectStatus,
  type Property,
} from "@/lib/project-store";
import { useDocumentAccent, useProjectAccent } from "@/lib/project-colors";
import { springLayout, springSoft } from "@/lib/motion";
import type { Project } from "@/lib/types";
import { useIsWide } from "@/hooks/use-media";
import { BlockList } from "@/components/blocks/block-list";
import { Sheet } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar, formatDue, parseDue } from "@/components/ui/calendar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TaskSheet } from "@/components/tasks/task-sheet";
import { ProjectHeader } from "./project-header";
import { PanelBody, ChatPanel } from "./chat-panel";

export function ProjectView({
  project,
  initialTask,
}: {
  project: Project;
  initialTask?: string;
}) {
  return (
    <ProjectStoreProvider
      projectId={project.id}
      due={project.due}
      initialTask={initialTask}
    >
      <ProjectShell project={project} />
    </ProjectStoreProvider>
  );
}

function ProjectShell({ project }: { project: Project }) {
  const ui = useProject((s) => s.ui);
  const setUi = useProject((s) => s.setUi);
  // ⌘K "Ask in this project" opens the chat.
  useEffect(() => {
    const open = (e: Event) => {
      if ((e as CustomEvent<string>).detail === project.id) setUi({ chatOpen: true, panel: "chat" });
    };
    window.addEventListener("squircle:open-chat", open);
    return () => window.removeEventListener("squircle:open-chat", open);
  }, [project.id, setUi]);
  const wide = useIsWide();
  const accent = useProjectAccent(project.id);
  useDocumentAccent(project.id);

  return (
    <div style={accent} className="flex min-h-svh min-w-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <ProjectHeader project={project} />
        {project.archived && <ArchivedBanner project={project} />}
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-9 md:px-16">
          <motion.div
            className="mx-auto flex flex-col"
            initial={false}
            animate={{ maxWidth: ui.width === "wide" ? 1040 : 720 }}
            transition={springLayout}
          >
            <TitleSection project={project} />
            <BlockList />
          </motion.div>
        </main>
      </div>
      {wide ? (
        <AnimatePresence>
          {ui.chatOpen && <ChatPanel key="chat" />}
        </AnimatePresence>
      ) : (
        <Sheet
          open={ui.chatOpen}
          onOpenChange={(v) => setUi({ chatOpen: v })}
          title={ui.panel === "chat" ? "Project chat" : "Project activity"}
          className="sm:w-[min(420px,100vw)]"
        >
          <PanelBody inSheet />
        </Sheet>
      )}
      <TaskSheet />
    </div>
  );
}

/** Shown on an archived project's page: it's still all here, and one click brings it back. */
function ArchivedBanner({ project }: { project: Project }) {
  const { restore, pending } = useArchiveProject();
  return (
    <div className="mx-4 mt-3 flex items-center gap-3 rounded-[10px] bg-hover-soft px-3.5 py-2.5 text-[13px] sm:mx-6 md:mx-16">
      <Archive size={15} className="shrink-0 text-muted" />
      <span className="min-w-0 flex-1 text-pretty text-ink-2">This project is archived. It&apos;s hidden from Home and the sidebar, and everything in it is kept.</span>
      <Button variant="ghost" size="sm" disabled={pending} onClick={() => restore(project)}>
        Restore
      </Button>
    </div>
  );
}

const STATUS: Record<ProjectStatus, { label: string; color: string }> = {
  "on-track": { label: "On track", color: "var(--success)" },
  "at-risk": { label: "At risk", color: "#D97706" },
  paused: { label: "Paused", color: "var(--disabled)" },
};

const chip =
  "inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 transition-colors hover:bg-hover";

function TitleSection({ project }: { project: Project }) {
  const tasks = useProjectTasks();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const status = useProject((s) => s.status);
  const due = useProject((s) => s.due);
  const properties = useProject((s) => s.properties);
  const setMeta = useProject((s) => s.setMeta);
  const [dueOpen, setDueOpen] = useState(false);
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springSoft}
      className="mb-10 flex flex-col gap-2"
    >
      <span className=" size-11 items-center justify-center rounded-[14px] bg-accent-soft text-accent-ink transition-colors duration-300 hidden">
        <Globe size={22} />
      </span>
      <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[32px]">
        {project.name}
      </h1>
      <p className="text-sm font-medium text-muted mb-2">{project.summary}</p>
      <div className="-ml-2 flex flex-wrap items-center gap-1">
        <Menu>
          <MenuTrigger asChild>
            <button type="button" className={chip}>
              <motion.span
                layout
                className="size-[7px] rounded-full"
                style={{ background: STATUS[status].color }}
              />
              {STATUS[status].label}
            </button>
          </MenuTrigger>
          <MenuContent>
            {(Object.keys(STATUS) as ProjectStatus[]).map((k) => (
              <MenuItem
                key={k}
                checked={k === status}
                icon={
                  <span
                    className="size-[7px] rounded-full"
                    style={{ background: STATUS[k].color }}
                  />
                }
                onSelect={() => setMeta({ status: k })}
              >
                {STATUS[k].label}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>

        <Popover open={dueOpen} onOpenChange={setDueOpen}>
          <PopoverTrigger asChild>
            <button type="button" className={chip}>
              Due {due}
            </button>
          </PopoverTrigger>
          <PopoverContent>
            <Calendar
              value={parseDue(due)}
              onChange={(d) => {
                setMeta({ due: formatDue(d), dueDate: d });
                setDueOpen(false);
              }}
            />
            {due && due !== "—" && (
              <button
                type="button"
                onClick={() => {
                  setMeta({ due: "—", dueDate: null });
                  setDueOpen(false);
                }}
                className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink"
              >
                Clear date
              </button>
            )}
          </PopoverContent>
        </Popover>

        <span className="inline-flex h-7 items-center gap-2 px-2 text-muted">
          <span className="inline-block h-1 w-16 overflow-hidden rounded-full bg-track">
            <motion.span
              className="block h-1 rounded-full bg-ink"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={springSoft}
            />
          </span>
          {done} of {total} done
        </span>

        <AnimatePresence initial={false}>
          {properties.map((p) => (
            <PropertyChip key={p.id} property={p} />
          ))}
        </AnimatePresence>
        <AddProperty />
      </div>
    </motion.section>
  );
}

function PropertyForm({
  initial,
  submitLabel,
  onSubmit,
  onRemove,
}: {
  initial?: { name: string; value: string };
  submitLabel: string;
  onSubmit: (name: string, value: string) => void;
  onRemove?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [value, setValue] = useState(initial?.value ?? "");
  const input =
    "h-8 w-full rounded-lg bg-bg px-2.5 text-[13px] text-ink outline-none";
  return (
    <form
      className="flex w-[240px] flex-col gap-2 p-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim(), value.trim());
      }}
    >
      <label className="text-[12px] text-muted" htmlFor="prop-name">
        Name
      </label>
      <input
        id="prop-name"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Budget, Client, Link…"
        className={input}
      />
      <label className="text-[12px] text-muted" htmlFor="prop-value">
        Value
      </label>
      <input
        id="prop-value"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Anything"
        className={input}
      />
      <div className="mt-1 flex gap-1.5">
        {onRemove && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            Remove
          </Button>
        )}
        <span className="flex-1" />
        <Button
          type="submit"
          variant="accent"
          size="sm"
          disabled={!name.trim()}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function AddProperty() {
  const add = useProject((s) => s.addProperty);
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={`${chip} text-faint`}>
          <Plus size={12} />
          Property
        </button>
      </PopoverTrigger>
      <PopoverContent>
        <PropertyForm
          submitLabel="Add"
          onSubmit={(n, v) => {
            add(n, v);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function PropertyChip({ property: p }: { property: Property }) {
  const update = useProject((s) => s.updateProperty);
  const remove = useProject((s) => s.removeProperty);
  const [open, setOpen] = useState(false);
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      layout
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className={chip}>
            <span className="text-muted">{p.name}</span>
            {p.value || "—"}
          </button>
        </PopoverTrigger>
        <PopoverContent>
          <PropertyForm
            initial={p}
            submitLabel="Save"
            onSubmit={(name, value) => {
              update(p.id, { name, value });
              setOpen(false);
            }}
            onRemove={() => remove(p.id)}
          />
        </PopoverContent>
      </Popover>
    </motion.span>
  );
}
