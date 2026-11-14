import type { ComponentType } from "react";
import { ChartBar, ChatsCircle, CheckCircle, File, Shapes, TextAa } from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";

type Icon = ComponentType<{ size?: number; className?: string }>;
import type { BlockType } from "@/lib/types";

export type BlockMeta = { type: BlockType; name: string; hint: string; icon: Icon; keywords: string[] };

/** Everything the "/" menu can add. Order here is menu order. */
export const BLOCK_MENU: BlockMeta[] = [
  { type: "note", name: "Note", hint: "Write freely, like a doc", icon: TextAa, keywords: ["text", "doc", "write", "heading"] },
  { type: "tasks", name: "Tasks", hint: "Same tasks, as a table or board", icon: CheckCircle, keywords: ["todo", "board", "table", "kanban", "list"] },
  { type: "canvas", name: "Canvas", hint: "Sketch ideas and map flows", icon: Shapes, keywords: ["whiteboard", "draw", "sketch", "diagram", "sticky"] },
  { type: "agent", name: "Agent", hint: "Give a repeating job to AI", icon: AgentGlyph, keywords: ["ai", "automate", "schedule", "bot"] },
  { type: "files", name: "Files", hint: "Drop files or paste links", icon: File, keywords: ["upload", "drive", "attachment", "link"] },
  { type: "thread", name: "Thread", hint: "Talk about this part of the page", icon: ChatsCircle, keywords: ["comment", "chat", "discussion"] },
  { type: "chart", name: "Chart", hint: "A live chart from your data", icon: ChartBar, keywords: ["graph", "metrics", "data"] },
];
