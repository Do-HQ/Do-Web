/**
 * Front-end data shapes. These mirror the planned Convex tables
 * (workspaces, projects, tasks, blocks, messages, agents, agentRuns, decisions)
 * so swapping mock data for live queries later is a drop-in change.
 */
import type { Priority, TaskStatus } from "@/components/ui/status";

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
};

export type Task = {
  id: Id;
  key: string;
  projectId: Id;
  title: string;
  status: TaskStatus;
  priority: Priority;
  owner: Owner;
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
