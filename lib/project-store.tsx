"use client";

import type { Step } from "@/lib/agent-steps";
import { seedOutputs, type Output, type OutputContent, type OutputVersion } from "@/lib/outputs";
import { createContext, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { createStore, useStore, type StoreApi } from "zustand";
import { toast } from "sonner";
import type { Block, BlockType, Owner, Task } from "@/lib/types";
import { NEXT_STATUS, type TaskStatus } from "@/components/ui/status";
import { useWorkspace } from "@/lib/workspace-store";
import { blockService, projectService } from "@/services";
import type { ApiBlock } from "@/lib/api/types";

/** authorId and avatarVersion are set for people with accounts, so their photo can show. */
export type ChatMessage = { id: string; who: string; agent: boolean; time: string; text: string; authorId?: string; avatarVersion?: string; /** ISO time, for ordering. */ at?: string; /** Changed after it was sent. */ edited?: boolean };
export type Comment = ChatMessage;
export type Property = { id: string; name: string; value: string };
export type ProjectStatus = "on-track" | "at-risk" | "paused";

export type ProjectUi = {
  width: "wide" | "narrow";
  density: "comfy" | "compact";
  /** The side panel is open. */
  chatOpen: boolean;
  /** What the side panel shows: the project's chat or its activity. */
  panel: "chat" | "activity";
};

type ProjectData = {
  projectId: string;
  status: ProjectStatus;
  due: string;
  properties: Property[];
  tasks: Task[];
  blocks: Block[];
  messages: ChatMessage[];
  comments: Record<string, Comment[]>;
  /** What agents (or people) made for each task. Editable, with versions. */
  outputs: Record<string, Output[]>;
  /** Agent plans you've edited, by task. Tasks without an entry use the agent's draft. */
  steps: Record<string, Step[]>;
  seq: number;
  autoAssign: boolean;
  granted: boolean;
  /** Block id the slash menu is open under, or null. */
  menuAfter: string | null;
  runningBlock: string | null;
  ranBlocks: Record<string, true>;
  /** Task shown in the side sheet. */
  openTaskId: string | null;
  /** A comment or chat message to scroll to and highlight once (from a notification link). */
  anchor: { kind: "comment" | "message"; id: string } | null;
  ui: ProjectUi;
};

type ProjectActions = {
  addTask: (title: string, status?: TaskStatus) => void;
  cycleStatus: (taskId: string) => void;
  setStatus: (taskId: string, status: TaskStatus) => void;
  updateTask: (taskId: string, patch: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  approveTask: (taskId: string, fromDecision?: boolean) => void;
  /** Save an edit as a new version (or replace the current one when `amend`). */
  editOutput: (taskId: string, outputId: string, content: OutputContent, opts?: { note?: string; amend?: boolean }) => void;
  restoreOutput: (taskId: string, outputId: string, versionId: string) => void;
  setSteps: (taskId: string, steps: Step[]) => void;
  openTask: (taskId: string | null) => void;
  setAnchor: (a: { kind: "comment" | "message"; id: string } | null) => void;
  setAutoAssign: (v: boolean) => void;
  insertBlock: (afterId: string | null, type: BlockType, props?: Record<string, unknown>) => void;
  removeBlock: (id: string) => void;
  moveBlock: (id: string, dir: -1 | 1) => void;
  reorderBlocks: (blocks: Block[]) => void;
  setBlockProps: (id: string, props: Record<string, unknown>) => void;
  openMenu: (afterId: string | null) => void;
  closeMenu: () => void;
  grantAccess: (fromDecision?: boolean) => void;
  runAgentBlock: (id: string) => void;
  setUi: (ui: Partial<ProjectUi>) => void;
  /** Status and due date; `dueDate` is the picked day (null clears it). Saved to the project. */
  setMeta: (meta: Partial<Pick<ProjectData, "status" | "due">> & { dueDate?: Date | null }) => void;
  /** Loads the saved page (blocks, status, due, properties) from the server. */
  hydrate: (saved: { blocks: ApiBlock[]; status: ProjectStatus; due: string; properties: Property[] }) => void;
  addProperty: (name: string, value: string) => void;
  updateProperty: (id: string, patch: Partial<Property>) => void;
  removeProperty: (id: string) => void;
};

export type ProjectState = ProjectData & ProjectActions;

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function guessAgent(title: string) {
  const t = title.toLowerCase();
  if (/email|copy|write|blog|post|text|caption/.test(t)) return "Writer agent";
  if (/test|qa|bug|check/.test(t)) return "QA agent";
  if (/research|scan|compare|find|competitor|survey/.test(t)) return "Research agent";
  if (/design|mock|layout|logo|image/.test(t)) return "Designer agent";
  return "Ops agent";
}

export const agentOwner = (name: string): Owner => ({ kind: "agent", id: name.toLowerCase().replace(/\s+/g, "-"), name });
export const personOwner = (name: string): Owner => ({ kind: "person", id: name.toLowerCase(), name });

function seed(projectId: string, due: string): ProjectData {
  const base: ProjectData = {
    projectId,
    status: projectId === "team-offsite" ? "paused" : "on-track",
    due,
    properties: [],
    tasks: [],
    blocks: [
      { id: "brief", type: "brief" },
      { id: "tasks", type: "tasks", props: { view: "table", primary: true } },
    ],
    messages: [],
    comments: {},
    outputs: seedOutputs(projectId),
    steps: {},
    seq: 1,
    autoAssign: true,
    granted: false,
    menuAfter: null,
    runningBlock: null,
    ranBlocks: {},
    openTaskId: null,
    anchor: null,
    ui: { width: "wide", density: "comfy", chatOpen: false, panel: "chat" },
  };
  if (projectId !== "website-relaunch") return base;
  return {
    ...base,
    seq: 25,
    blocks: [
      ...base.blocks,
      { id: "files", type: "files" },
      { id: "agent", type: "agent" },
      { id: "chart", type: "chart" },
      { id: "thread", type: "thread" },
    ],
    tasks: [
      { id: "t21", key: "SQ-21", projectId, title: "Write pricing page copy", status: "doing", priority: 3, owner: agentOwner("Writer agent"), due: "Dec 4", label: "Copy", live: "Waiting for your review" },
      { id: "t19", key: "SQ-19", projectId, title: "Competitor scan", status: "doing", priority: 2, owner: agentOwner("Research agent"), due: "Dec 5", label: "Research", live: "Reading 3 of 5 sites" },
      { id: "t17", key: "SQ-17", projectId, title: "Build pricing page", status: "doing", priority: 2, owner: personOwner("Tunde"), due: "Dec 9", label: "Dev" },
      { id: "t18", key: "SQ-18", projectId, title: "Set up analytics", status: "todo", priority: 4, owner: agentOwner("Ops agent"), due: "Dec 6", label: "Ops", flag: "Needs access" },
      { id: "t22", key: "SQ-22", projectId, title: "Write launch email", status: "todo", priority: 2, owner: agentOwner("Writer agent"), due: "Dec 12", label: "Copy" },
      { id: "t23", key: "SQ-23", projectId, title: "Test on phones", status: "todo", priority: 1, owner: agentOwner("QA agent"), due: "Dec 14", label: "QA" },
      { id: "t24", key: "SQ-24", projectId, title: "Go live", status: "todo", priority: 3, owner: personOwner("Ada"), due: "Dec 18", label: "Launch" },
      { id: "t12", key: "SQ-12", projectId, title: "Homepage design", status: "done", priority: 2, owner: personOwner("Tunde"), due: "Nov 10", label: "Design" },
      { id: "t11", key: "SQ-11", projectId, title: "Sitemap and page list", status: "done", priority: 1, owner: agentOwner("Research agent"), due: "Nov 8", label: "Research" },
      { id: "t10", key: "SQ-10", projectId, title: "Brand refresh brief", status: "done", priority: 1, owner: personOwner("Ada"), due: "Nov 6", label: "Design" },
    ],
    messages: [
      { id: "m1", who: "Research agent", agent: true, time: "9:12", text: "Sitemap is done. I saved 3 pricing layouts worth borrowing to Files." },
      { id: "m2", who: "Ada", agent: false, time: "9:40", text: "@Writer keep the pricing headline under 12 words." },
      { id: "m3", who: "Writer agent", agent: true, time: "10:05", text: "Done. Pricing copy is ready for Ada to review." },
      { id: "m4", who: "Tunde", agent: false, time: "10:21", text: "Homepage is merged. Starting the pricing page." },
    ],
    comments: {
      t21: [
        { id: "c1", who: "Ada", agent: false, time: "9:40", text: "Keep the headline under 12 words, please." },
        { id: "c2", who: "Writer agent", agent: true, time: "10:05", text: "Done. The headline is now 5 words. The longer version is in the history if you prefer it." },
      ],
    },
  };
}

function createProjectStore(projectId: string, due: string) {
  return createStore<ProjectState>()((set, get) => {
    const patchTask = (id: string, patch: Partial<Task>) =>
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

    /* Saving the page. Changes show at once; these send them to the server. */
    const saveBlock = (p: Promise<unknown>) => p.catch((e: Error) => toast.error(`Couldn't save the page: ${e.message}`));
    const saveOrder = () => saveBlock(blockService.order(projectId, get().blocks.map((b) => b.id)));
    const propTimers = new Map<string, ReturnType<typeof setTimeout>>();
    const flushProps = (id: string) => {
      clearTimeout(propTimers.get(id));
      propTimers.delete(id);
      const b = get().blocks.find((x) => x.id === id);
      if (b) saveBlock(blockService.update(id, b.props ?? {}));
    };
    let propertiesTimer: ReturnType<typeof setTimeout> | undefined;
    const saveProperties = () => {
      clearTimeout(propertiesTimer);
      propertiesTimer = setTimeout(() => {
        const properties = get().properties.filter((p) => p.name.trim());
        saveBlock(projectService.update(projectId, { properties }));
      }, 500);
    };

    return {
      ...seed(projectId, due),

      addTask: (raw, status = "todo") => {
        const title = raw.trim();
        if (!title) return;
        const { seq, autoAssign } = get();
        const id = uid();
        const task: Task = {
          id,
          key: `SQ-${seq}`,
          projectId,
          title,
          status,
          priority: 0,
          owner: autoAssign ? { kind: "pending" } : personOwner("You"),
        };
        set((s) => ({ tasks: [task, ...s.tasks], seq: s.seq + 1 }));
        if (!autoAssign) return;
        setTimeout(() => {
          if (!get().tasks.some((t) => t.id === id)) return;
          const who = guessAgent(title);
          patchTask(id, { owner: agentOwner(who), status: "doing", priority: 2, due: "Dec 10", live: "Reading the brief…" });
          toast.success(`${who} picked up “${title}”`);
        }, 1200);
      },

      cycleStatus: (taskId) => {
        const t = get().tasks.find((x) => x.id === taskId);
        if (t) get().setStatus(taskId, NEXT_STATUS[t.status]);
      },

      setStatus: (taskId, status) => {
        const t = get().tasks.find((x) => x.id === taskId);
        if (!t || t.status === status) return;
        patchTask(taskId, { status, live: status === "done" ? undefined : t.live });
        if (status === "done") toast.success(`${t.key} marked done`);
      },

      updateTask: (taskId, patch) => patchTask(taskId, patch),

      deleteTask: (taskId) => {
        const t = get().tasks.find((x) => x.id === taskId);
        set((s) => ({ tasks: s.tasks.filter((x) => x.id !== taskId), openTaskId: s.openTaskId === taskId ? null : s.openTaskId }));
        if (t) toast.success(`Deleted ${t.key}`);
      },

      approveTask: (taskId, fromDecision) => {
        patchTask(taskId, { status: "done", live: undefined });
        if (!fromDecision) {
          toast.success("Approved. Tunde has been told the copy is ready.");
          // Keep "Needs you" in sync with what happened here.
          if (taskId === "t21") useWorkspace.getState().resolve("copy", "Approved. Tunde has been told the copy is ready.", { silent: true, fromProject: true });
        }
      },

      editOutput: (taskId, outputId, content, opts) =>
        set((s) => ({
          outputs: {
            ...s.outputs,
            [taskId]: (s.outputs[taskId] ?? []).map((o) => {
              if (o.id !== outputId) return o;
              const cur = o.versions[0];
              // Typing keeps amending your own latest edit; a new version starts when someone else made the last one.
              const mine = cur && cur.by === "You" && !cur.agent;
              const next: OutputVersion = { id: uid(), by: "You", agent: false, time: now(), note: opts?.note ?? "Edited by you", content };
              if ((opts?.amend ?? true) && mine) return { ...o, versions: [{ ...cur, content, time: now() }, ...o.versions.slice(1)] };
              return { ...o, versions: [next, ...o.versions] };
            }),
          },
        })),

      restoreOutput: (taskId, outputId, versionId) =>
        set((s) => ({
          outputs: {
            ...s.outputs,
            [taskId]: (s.outputs[taskId] ?? []).map((o) => {
              const v = o.versions.find((x) => x.id === versionId);
              if (o.id !== outputId || !v) return o;
              return { ...o, versions: [{ id: uid(), by: "You", agent: false, time: now(), note: `Restored “${v.note}”`, content: v.content }, ...o.versions] };
            }),
          },
        })),

      setSteps: (taskId, steps) => set((s) => ({ steps: { ...s.steps, [taskId]: steps } })),

      openTask: (taskId) => set({ openTaskId: taskId }),
      setAnchor: (anchor) => set({ anchor }),
      setAutoAssign: (v) => set({ autoAssign: v }),

      insertBlock: (afterId, type, props) => {
        const block: Block = { id: crypto.randomUUID(), type, props: type === "tasks" ? { view: "board", ...props } : props };
        set((s) => {
          const blocks = [...s.blocks];
          const at = afterId ? blocks.findIndex((b) => b.id === afterId) + 1 : blocks.length;
          blocks.splice(at, 0, block);
          return { blocks, menuAfter: null };
        });
        const ids = get().blocks.map((b) => b.id);
        saveBlock(blockService.create(projectId, { id: block.id, type, position: ids.indexOf(block.id), props: block.props }).then(() => saveOrder()));
      },

      removeBlock: (id) => {
        const before = get().blocks;
        const at = before.findIndex((b) => b.id === id);
        if (at < 0) return;
        const removed = before[at]!;
        set({ blocks: before.filter((b) => b.id !== id) });
        flushProps(id);
        saveBlock(blockService.remove(id));
        toast.success("Block removed", {
          action: {
            label: "Undo",
            onClick: () => {
              set((s) => {
                const blocks = [...s.blocks];
                blocks.splice(Math.min(at, blocks.length), 0, removed);
                return { blocks };
              });
              saveBlock(blockService.create(projectId, { id: removed.id, type: removed.type, position: at, props: removed.props }).then(() => saveOrder()));
            },
          },
        });
      },
      moveBlock: (id, dir) =>
        set((s) => {
          const i = s.blocks.findIndex((b) => b.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= s.blocks.length) return s;
          const blocks = [...s.blocks];
          [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
          queueMicrotask(saveOrder);
          return { blocks };
        }),
      reorderBlocks: (blocks) => {
        set({ blocks });
        saveOrder();
      },
      setBlockProps: (id, props) => {
        set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, props: { ...b.props, ...props } } : b)) }));
        // Typing in a block saves half a second after the last change.
        clearTimeout(propTimers.get(id));
        propTimers.set(id, setTimeout(() => flushProps(id), 500));
      },

      openMenu: (afterId) => set((s) => ({ menuAfter: s.menuAfter === afterId ? null : afterId })),
      closeMenu: () => set({ menuAfter: null }),

      grantAccess: (fromDecision) => {
        if (get().granted) return;
        set({ granted: true });
        patchTask("t18", { status: "doing", flag: undefined, live: "Connecting Google Analytics…" });
        if (!fromDecision) {
          toast.success("Ops agent is back on analytics");
          useWorkspace.getState().resolve("ga", "Access granted. The Ops agent is back on analytics.", { silent: true, fromProject: true });
        }
      },

      runAgentBlock: (id) => {
        set({ runningBlock: id });
        setTimeout(() => {
          set((s) => ({ runningBlock: null, ranBlocks: { ...s.ranBlocks, [id]: true } }));
          toast.success("Research agent found 2 changes");
        }, 2200);
      },

      setUi: (ui) => set((s) => ({ ui: { ...s.ui, ...ui } })),
      setMeta: ({ dueDate, ...meta }) => {
        set(meta);
        const patch: { status?: string; due?: string } = {};
        if (meta.status) patch.status = meta.status;
        if (dueDate !== undefined) {
          const pad = (n: number) => String(n).padStart(2, "0");
          patch.due = dueDate ? `${dueDate.getFullYear()}-${pad(dueDate.getMonth() + 1)}-${pad(dueDate.getDate())}` : "";
        }
        if (Object.keys(patch).length) saveBlock(projectService.update(projectId, patch).then(() => undefined));
      },
      addProperty: (name, value) => {
        set((s) => ({ properties: [...s.properties, { id: uid(), name, value }] }));
        saveProperties();
      },
      updateProperty: (id, patch) => {
        set((s) => ({ properties: s.properties.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
        saveProperties();
      },
      removeProperty: (id) => {
        set((s) => ({ properties: s.properties.filter((p) => p.id !== id) }));
        saveProperties();
      },
      hydrate: (saved) =>
        set({
          blocks: saved.blocks.map((b) => ({ id: b.id, type: b.type, props: b.props && Object.keys(b.props).length ? b.props : undefined })),
          status: saved.status,
          due: saved.due,
          properties: saved.properties,
        }),
    };
  });
}

// One store per project, kept for the session so state survives navigation.
const stores = new Map<string, StoreApi<ProjectState>>();
export function getProjectStore(projectId: string, due = "") {
  let s = stores.get(projectId);
  if (!s) {
    s = createProjectStore(projectId, due);
    stores.set(projectId, s);
  }
  return s;
}

const ProjectStoreContext = createContext<StoreApi<ProjectState> | null>(null);

export function ProjectStoreProvider({
  projectId,
  due,
  initialTask,
  children,
}: {
  projectId: string;
  due: string;
  initialTask?: string;
  children: React.ReactNode;
}) {
  const qc = useQueryClient();
  const [store] = useState(() => {
    const s = getProjectStore(projectId, due);
    // The server's saved page (loaded with the project) replaces the defaults.
    const saved = qc.getQueryData<{ project: { status: ProjectStatus; due: string; properties?: Property[] }; blocks?: ApiBlock[] }>(["project", projectId]);
    if (saved?.blocks) s.getState().hydrate({ blocks: saved.blocks, status: saved.project.status, due: saved.project.due, properties: saved.project.properties ?? [] });
    return s;
  });
  // Links (from notifications, emails) say what to open: ?task=, and the exact
  // ?comment= or chat ?message= to scroll to. Runs again when the link changes.
  const params = useSearchParams();
  const task = params.get("task") ?? initialTask ?? null;
  const comment = params.get("comment");
  const message = params.get("message");
  useEffect(() => {
    const s = store.getState();
    if (task) s.openTask(task);
    if (task && comment) s.setAnchor({ kind: "comment", id: comment });
    else if (message) {
      s.setUi({ chatOpen: true, panel: "chat" });
      s.setAnchor({ kind: "message", id: message });
    }
  }, [task, comment, message, store]);
  return <ProjectStoreContext.Provider value={store}>{children}</ProjectStoreContext.Provider>;
}

/** The open project's id, or null outside a project page. */
export function useOptionalProjectId(): string | null {
  return useContext(ProjectStoreContext)?.getState().projectId ?? null;
}

export function useProject<T>(selector: (s: ProjectState) => T): T {
  const store = useContext(ProjectStoreContext);
  if (!store) throw new Error("useProject must be used inside ProjectStoreProvider");
  return useStore(store, selector);
}

/**
 * Scrolls to the linked comment or message once it's on screen, and
 * highlights it briefly. Returns the id being highlighted.
 */
export function useJumpTo(kind: "comment" | "message", ids: string[]): string | null {
  const anchor = useProject((s) => s.anchor);
  const setAnchor = useProject((s) => s.setAnchor);
  const [lit, setLit] = useState<string | null>(null);
  const target = anchor?.kind === kind && ids.includes(anchor.id) ? anchor.id : null;
  useEffect(() => {
    if (!target) return;
    // Wait a frame for the sheet or panel to lay out, then scroll.
    const raf = requestAnimationFrame(() => {
      document.getElementById(`${kind}-${target}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setLit(target);
      setAnchor(null);
      // Done with it: a reload shouldn't jump again.
      const url = new URL(window.location.href);
      url.searchParams.delete(kind);
      window.history.replaceState(window.history.state, "", url);
    });
    const t = setTimeout(() => setLit(null), 2200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [target, kind, setAnchor]);
  return lit;
}
