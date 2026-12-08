/**
 * Front-end data shapes. These mirror the planned Convex tables
 * (workspaces, projects, tasks, blocks, messages, agents, agentRuns, decisions)
 * so swapping mock data for live queries later is a drop-in change.
 */
import type { Priority, TaskStatus } from "@/components/ui/status";

/** One column of a project's board. Its kind is what the rest of the app reads (open or done). */
export type ProjectStatus = { id: string; name: string; kind: TaskStatus; icon?: string };

export type Id = string;

export type Person = { id: Id; name: string };
export type AgentRef = { id: Id; name: string };

export type Owner =
  | { kind: "agent"; id: Id; name: string }
  | { kind: "person"; id: Id; name: string; fullName?: string; avatarVersion?: string }
  | { kind: "pending" };

export type Project = {
  id: Id;
  name: string;
  summary: string;
  color: string;
  due: string;
  status: "on-track" | "at-risk" | "paused";
  /** The project's own fields ("Budget: $4,000"). */
  properties?: { id: string; name: string; value: string }[];
  /** Task statuses in board order (the built-ins plus the project's own). */
  statuses?: ProjectStatus[];
  /** Hidden from Home, the sidebar and lists; kept in full and can be restored. */
  archived?: boolean;
};

export type Task = {
  id: Id;
  key: string;
  projectId: Id;
  title: string;
  /** The kind of status: to do, doing or done. */
  status: TaskStatus;
  /** Which of the project's statuses, when it isn't the built-in for its kind. */
  statusId?: string;
  priority: Priority;
  /** The lead. */
  owner: Owner;
  /** People and agents working on it with the lead. */
  helpers?: Owner[];
  due?: string;
  label?: string;
  /** What an agent is doing right now, shown inline with a pulsing dot. */
  live?: string;
  /** Why it's stuck, e.g. "Needs access". */
  flag?: string;
};

export type BlockType = "brief" | "tasks" | "note" | "canvas" | "agent" | "files" | "thread" | "chart";

export type Block = {
  id: Id;
  type: BlockType;
  /** Per-block settings, e.g. { view: "table" | "board" } for tasks. */
  props?: Record<string, unknown>;
};

export type DecisionKind = "approval" | "access" | "question" | "spend";
