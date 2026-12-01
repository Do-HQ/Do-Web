import { request } from "./http";
import { toTask, type ApiOwner, type ApiTask } from "@/lib/api/types";

/**
 * What a task's timing means for its project, worked out from dates (no AI):
 * how soon it's due, how much room the project's deadline leaves, and what is
 * planned to start only once it's done.
 */
export type ApiImpact = {
  taskId: string;
  /** How much a slip would cost. */
  level: "high" | "medium" | "low";
  /** Calendar days until due (negative: overdue); null without a due date. */
  dueIn: number | null;
  /** Working days between its due date and the project's deadline (negative: after it); null without a deadline. */
  slack: number | null;
  waiting: { id: string; key: string; title: string; owner: ApiOwner }[];
  headline: string;
  points: string[];
};
export type ApiFocusItem = { task: ApiTask; project: string; impact: ApiImpact };

export const insightService = {
  /** Your open tasks, most pressing first, each with its impact. */
  focus: () => request<{ items: ApiFocusItem[] }>("me/focus").then((r) => r.items.map((i) => ({ ...i, task: toTask(i.task) }))),
  impact: (taskId: string) => request<ApiImpact>(`tasks/${encodeURIComponent(taskId)}/impact`),
};
