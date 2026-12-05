import type { Task } from "@/lib/types";

/** One step in an agent's plan for a task. Done steps are history; the rest can be edited. */
export type Step = {
  id: string;
  title: string;
  detail?: string;
  state: "done" | "doing" | "todo";
  needsApproval?: boolean;
  /** A helper agent the lead handed this step to. */
  agentId?: string;
  agentName?: string;
};

const TEMPLATES: Record<string, string[]> = {
  Writer: ["Read the brief and related files", "Outline the key points", "Write a first draft", "Send it to you for review"],
  Research: ["Collect sources", "Read and take notes", "Compare what it found", "Summarize it in a sheet"],
  Ops: ["Check it has access to the tools it needs", "Set it up", "Test that it works", "Report back in chat"],
  QA: ["List what to test", "Test on phones and browsers", "Log problems as tasks", "Check the fixes"],
  Designer: ["Gather references", "Sketch a few options", "Refine the strongest one", "Share it for review"],
  Planner: ["Read the goal and dates", "Break it into steps", "Suggest owners and dates", "Ask you to confirm"],
  Recruiter: ["Read the role brief", "Screen new applicants", "Shortlist the strongest", "Book interviews with you"],
};

let n = 0;
const sid = () => `s${Date.now().toString(36)}${(n++).toString(36)}`;

/** The plan an agent drafts for a task before you edit it. */
export function draftSteps(t: Task): Step[] {
  if (t.owner.kind !== "agent") return [];
  if (t.id === "t21") {
    const approved = t.status === "done";
    return [
      { id: "t21a", title: "Read the brand guide and the new homepage", detail: "Brand guide.pdf · Homepage design", state: "done" },
      { id: "t21b", title: "Compare 3 competitor pricing pages", detail: "From the Competitor scan task", state: "done" },
      { id: "t21c", title: "Write 3 headlines and keep the shortest", detail: "Following Ada's note: under 12 words", state: "done" },
      { id: "t21d", title: "Draft plan descriptions and an FAQ", detail: "6 questions, 240 words", state: "done" },
      { id: "t21e", title: approved ? "Approved" : "Wait for Ada to review", detail: approved ? "Just now" : "Nothing goes live until it's approved", state: approved ? "done" : "doing" },
    ];
  }
  const agent = t.owner.name;
  const titles = TEMPLATES[agent] ?? ["Read the project brief", "Do the work", "Check it", "Send it to you for review"];
  const doneCount = t.status === "done" ? titles.length : t.status === "doing" ? Math.floor(titles.length / 2) : 0;
  return titles.map((title, i) => ({
    id: `${t.id}-${i}`,
    title,
    detail: i === doneCount && t.status === "doing" ? t.live : undefined,
    state: i < doneCount ? "done" : i === doneCount && t.status === "doing" ? "doing" : "todo",
  }));
}

export const newStep = (title: string): Step => ({ id: sid(), title, state: "todo" });
