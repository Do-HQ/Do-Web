/**
 * Shapes the API returns (mirrors the Go structs in Squircle-Backend/internal/store/models.go),
 * plus mappers into the shapes the UI already renders. Components never see API shapes.
 */
import { addYears, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";
import type { Project, Task, Owner } from "@/lib/types";
import type { Decision, DecisionAction } from "@/lib/workspace-store";
import { normalizeContent, type Output, type OutputContent } from "@/lib/outputs";
import type { Step } from "@/lib/agent-steps";
import type { Comment } from "@/lib/project-store";
import { BUILTIN_STATUSES, type Priority } from "@/components/ui/status";

export type ApiOwner = { kind: "agent" | "person" | "none"; id?: string; name?: string; avatarVersion?: string };
/** avatarVersion is set when they have a photo (see PersonAvatar / avatarUrl). */
export type ApiUser = { id: string; email: string; name: string; avatarVersion?: string };
export type ApiRole = "admin" | "member" | "guest";
export type ApiBlock = { id: string; type: "brief" | "tasks" | "note" | "canvas" | "agent" | "files" | "thread" | "chart"; position: number; props: Record<string, unknown> };
export type ApiKnowledgeItem = { id: string; kind: "link" | "doc"; title: string; url: string; chars: number; status: "reading" | "ready" | "failed"; error: string; addedBy: string; createdAt: string };
export type ApiKnowledge = { about: string; voice: string; items: ApiKnowledgeItem[] };
/** approvals: an agent waits for a person (sent to admins); digest: the Monday email about your week. */
export type ApiEmailPrefs = { off?: boolean; assigned?: boolean; mentioned?: boolean; commented?: boolean; completed?: boolean; reminders?: boolean; priority?: boolean; approvals?: boolean; digest?: boolean };
/** Reminders before your tasks are due: off, or how many days ahead (0 is the morning it's due; 1 if unset). */
export type ApiReminderPrefs = { off?: boolean; daysBefore?: number };
/** nonAi is Simple mode: projects start from a name, dates and your own breakdown, without AI. */
export type ApiPrefs = { timezone?: string; workStart?: string; workEnd?: string; workdays?: string[]; reduceMotion?: boolean; email?: ApiEmailPrefs; reminders?: ApiReminderPrefs; nonAi?: boolean };
/** You, with what only you see. */
export type ApiProfile = ApiUser & { title: string; avatar: string; prefs: ApiPrefs };
export type ApiAgentWork = {
  taskId: string;
  projectId: string;
  title: string;
  project: string;
  state: "live" | "waiting" | "queued" | "done" | "failed";
  when: string;
  /** A link a connected agent gave with a report (no task). */
  url?: string;
};
/** Where a connected agent runs. */
export type AgentPlatform =
  | "n8n" | "zapier" | "make" | "langgraph" | "crewai" | "openai" | "claude" | "relevance" | "custom"
  // MCP clients: they connect to Squircle's MCP server and pull their work.
  | "claude-code" | "codex" | "cursor" | "mcp" | "claude-ai" | "chatgpt"
  // A tool a person runs by hand; its work is relayed on the task or emailed in.
  | "relayed"
  // Another agent that sends work in over A2A.
  | "a2a";
/** A connected agent's setup. The key is only present right after connecting or making a new one. */
export type ApiConnection = {
  agent: ApiAgent;
  key?: string;
  webhookUrl: string;
  webhookSecret: string;
  apiBase: string;
  /** The agent's email-in address; "" when email-in isn't set up on the server. */
  inboxAddress?: string;
};
export type ApiDelivery = {
  id: string;
  event: string;
  status: "queued" | "sent" | "failed";
  attempts: number;
  responseCode: number | null;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
  nextAt: string;
};
export type ApiAgentActivity = ApiAgent & {
  now: string;
  working: boolean;
  doneWeek: number;
  waiting: number;
  approved: number;
  reviewed: number;
  tokensWeek: number;
  recent: ApiAgentWork[];
  /** The last 30 days, from its runs' timelines. */
  stats?: ApiAgentStats;
};
export type ApiAgentStats = {
  finished: number;
  avgWorkingMs: number;
  avgWaitingMs: number;
  questions: number;
  /** Approvals answered, and how many were approved without changes first. */
  reviewed: number;
  firstTry: number;
};
/** A plan drafted from a goal; nothing is saved until the project is created. */
/**
 * priority is 0 (none) to 4 (urgent); start and due are YYYY-MM-DD, laid out across the project's dates by the server.
 * The draft's own start/due are the span the tasks fill: the person's deadline, else the planner's suggested date
 * (suggestedDue, with dateNote saying why, or warning that a deadline is tight). workdays is what the tasks add up to.
 */
export type ApiDraft = {
  name: string;
  summary: string;
  model: string;
  stages: { name: string; tasks: { title: string; agentId: string; priority?: number; days?: number; start?: string; due?: string }[] }[];
  start?: string;
  due?: string;
  suggestedDue?: string;
  dateNote?: string;
  workdays?: number;
};
export type ApiNewTask = { title: string; label?: string; agentId?: string; priority?: number; start?: string; due?: string };
export type ApiMember = ApiUser & { title: string; role: ApiRole; joinedAt: string };
export type ApiInvite = { id: string; email: string; role: ApiRole; invitedBy: string; createdAt: string; expiresAt: string };
export type ApiSentInvite = ApiInvite & { emailed: boolean; devLink?: string };
export type ApiAgent = {
  id: string;
  name: string;
  job: string;
  approval: string[];
  paused: boolean;
  /** A palette name from lib/agent-look; "" means the default for this agent. */
  color: string;
  /** An icon name from lib/agent-look; "" means the Squircle glyph. */
  icon: string;
  /** Standing notes on how it works, added to every prompt. */
  instructions: string;
  /** "squircle" runs here; "external" is a connected agent that runs elsewhere. */
  kind?: "squircle" | "external";
  platform?: AgentPlatform | "";
  /** Whether work is sent to it by webhook (agents that only report have none). */
  hasWebhook?: boolean;
  keyPrefix?: string;
  lastSeenAt?: string | null;
};
export type AgentPatch = Partial<Pick<ApiAgent, "name" | "job" | "approval" | "paused" | "color" | "icon" | "instructions">>;

export type ApiProject = {
  id: string;
  name: string;
  summary: string;
  color: string;
  status: "on-track" | "at-risk" | "off-track" | "paused" | "done";
  due: string | null;
  properties?: { id: string; name: string; value: string }[];
  /** Task statuses in board order; always includes the built-ins todo, doing and done. */
  statuses?: ApiTaskStatus[];
  createdAt: string;
  /** Set while the project is archived. */
  archivedAt?: string | null;
  stats?: { tasks: number; done: number; agentsWorking: number; waiting: number };
};

export type ApiTaskStatus = { id: string; name: string; kind: "todo" | "doing" | "done"; icon?: string };

export type ApiTask = {
  id: string;
  projectId: string;
  key: string;
  title: string;
  status: "todo" | "doing" | "done";
  /** One of the project's own statuses; null means the built-in for `status`. */
  statusId?: string | null;
  priority: number;
  /** The lead. */
  owner: ApiOwner;
  /** People and agents working on it with the lead. */
  helpers?: ApiOwner[];
  due: string | null;
  /** YYYY-MM-DD; on or before due. */
  start?: string | null;
  /** HH:MM on the due date; without it the task takes the whole day. */
  dueTime?: string | null;
  /** Minutes it takes, when it has a time. */
  duration?: number | null;
  label: string | null;
  live: string | null;
  position: number;
  updatedAt: string;
};

export type ApiStep = {
  id: string;
  taskId: string;
  position: number;
  title: string;
  detail: string | null;
  state: "todo" | "doing" | "done";
  needsApproval: boolean;
  editedByUser: boolean;
  /** The helper agent this step was handed to; null means the task's lead. */
  agentId?: string | null;
  agentName?: string;
};

/** One line of a project's Activity: who did what, to which task, and when. */
export type ApiActivity = {
  id: string;
  kind: string;
  at: string;
  actor: ApiOwner;
  taskId: string | null;
  taskKey?: string;
  taskTitle?: string;
  detail?: string;
};

/** A task as a reference shows it outside its project: in a note's #SQ-12 chip or card. */
export type ApiTaskChip = {
  id: string;
  key: string;
  title: string;
  status: "todo" | "doing" | "done";
  statusId: string | null;
  priority: number;
  due: string | null;
  owner: ApiOwner;
  projectId: string;
  projectName: string;
  projectColor: string;
};

/** A line in a note that reads like a task, with the task filled in. start/end mark the words (UTF-16 offsets). */
export type ApiTaskSuggestion = {
  block: string;
  quote: string;
  start: number;
  end: number;
  title: string;
  projectId?: string;
  startDate?: string;
  due?: string;
  priority: number;
  owner: ApiOwner;
  why?: string;
};

/** A page of a person's jotter. `content` comes only with one opened note. */
export type ApiNote = {
  id: string;
  owner: ApiOwner;
  title: string;
  shared: boolean;
  content?: unknown;
  updatedAt: string;
  createdAt: string;
  mine: boolean;
};

export type ApiMessage = { id: string; projectId: string; taskId: string | null; author: ApiOwner; body: string; createdAt: string; editedAt?: string | null };
export type ApiVersion = { id: string; author: ApiOwner; note: string; content: OutputContent; createdAt: string };
export type ApiOutput = { id: string; taskId: string; title: string; kind: OutputContent["kind"]; versions: ApiVersion[] };

export type ApiDecision = {
  id: string;
  projectId: string | null;
  taskId: string | null;
  runId: string | null;
  kind: "approval" | "access" | "choice" | "spend" | "question";
  title: string;
  why: string;
  payload: Record<string, unknown>;
  status: "open" | "approved" | "changes" | "declined";
  result: string | null;
  createdAt: string;
  projectName: string | null;
  taskTitle: string | null;
  from: string | null;
};

export type ApiRun = { id: string; status: string; taskId: string | null };
export type ApiTaskDetail = { task: ApiTask; steps: ApiStep[]; outputs: ApiOutput[]; comments: ApiMessage[]; timeline?: ApiTimeline };

/** What happened on a task's agent runs, oldest first, and how long each run took. */
export type ApiTimelineEvent = {
  kind: "started" | "progress" | "step" | "asked" | "answered" | "output" | "done" | "failed" | "pushed" | "pr_opened" | "pr_merged" | "pr_closed" | "dispatched";
  text: string;
  at: string;
  agent: ApiOwner;
  /** Who answered (answered events). */
  by: string | null;
};
export type ApiRunSpan = {
  runId: string;
  agent: ApiOwner;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  workingMs: number;
  waitingMs: number;
  questions: number;
};
export type ApiTimeline = { events: ApiTimelineEvent[]; runs: ApiRunSpan[] };

// ---------- dates ----------

/** "2026-12-04" -> "Dec 4" (the UI's short label). */
export function dueLabel(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const d = parseISO(iso);
  return isValid(d) ? format(d, "MMM d") : undefined;
}

/** A Date, or a short label like "Dec 4", -> "2026-12-04". Labels months in the past roll into next year. */
export function toISODate(v: Date | string | undefined): string {
  if (!v) return "";
  if (v instanceof Date) return format(v, "yyyy-MM-dd");
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  let d = new Date(`${v} ${new Date().getFullYear()}`);
  if (!isValid(d)) return "";
  if (differenceInCalendarDays(d, new Date()) < -90) d = addYears(d, 1);
  return format(d, "yyyy-MM-dd");
}

const clock = (iso: string) => format(parseISO(iso), "HH:mm");

// ---------- mappers ----------

function toOwner(o: ApiOwner): Owner {
  if (o.kind === "agent") return { kind: "agent", id: o.id!, name: o.name! };
  if (o.kind === "person") return { kind: "person", id: o.id!, name: o.name!.split(" ")[0]!, fullName: o.name, avatarVersion: o.avatarVersion };
  return { kind: "person", id: "", name: "Unassigned" };
}

export function toTask(t: ApiTask): Task & { dueDate?: string; startDate?: string; dueTime?: string; duration?: number } {
  return {
    id: t.id,
    key: t.key,
    projectId: t.projectId,
    title: t.title,
    status: t.status,
    statusId: t.statusId ?? undefined,
    priority: Math.min(4, Math.max(0, t.priority)) as Priority,
    owner: toOwner(t.owner),
    helpers: (t.helpers ?? []).map(toOwner),
    due: dueLabel(t.due),
    dueDate: t.due ?? undefined,
    startDate: t.start ?? undefined,
    dueTime: t.dueTime ?? undefined,
    duration: t.duration ?? undefined,
    label: t.label ?? undefined,
    live: t.live ?? undefined,
  };
}

export type ProjectProgress = { pct: number; agents: string; working: boolean };

export function toProject(p: ApiProject): Project & { progress?: ProjectProgress } {
  const s = p.stats;
  return {
    progress: s && {
      pct: s.tasks ? Math.round((s.done / s.tasks) * 100) : 0,
      working: s.agentsWorking > 0,
      agents: s.waiting > 0 ? "Waiting on you" : s.agentsWorking > 0 ? `${s.agentsWorking} agent${s.agentsWorking === 1 ? "" : "s"} working` : "Nothing running",
    },
    id: p.id,
    name: p.name,
    summary: p.summary,
    color: p.color,
    due: dueLabel(p.due) ?? "—",
    status: p.status === "paused" ? "paused" : p.status === "at-risk" || p.status === "off-track" ? "at-risk" : "on-track",
    properties: p.properties ?? [],
    statuses: p.statuses?.length ? p.statuses : BUILTIN_STATUSES,
    archived: !!p.archivedAt,
  };
}

export function toStep(s: ApiStep): Step {
  return { id: s.id, title: s.title, detail: s.detail ?? undefined, state: s.state, needsApproval: s.needsApproval, agentId: s.agentId ?? undefined, agentName: s.agentName || undefined };
}

export function toComment(m: ApiMessage): Comment {
  return {
    id: m.id,
    who: m.author.name || "Someone",
    agent: m.author.kind === "agent",
    time: clock(m.createdAt),
    at: m.createdAt,
    text: m.body,
    authorId: m.author.kind === "person" ? m.author.id : undefined,
    avatarVersion: m.author.avatarVersion,
    edited: !!m.editedAt,
  };
}

export function toOutput(o: ApiOutput): Output {
  return {
    id: o.id,
    title: o.title,
    versions: o.versions.map((v) => ({
      id: v.id,
      by: v.author.name || (v.author.kind === "agent" ? "Agent" : "Someone"),
      agent: v.author.kind === "agent",
      authorId: v.author.kind === "person" ? v.author.id : undefined,
      avatarVersion: v.author.avatarVersion,
      time: clock(v.createdAt),
      at: v.createdAt,
      note: v.note,
      content: normalizeContent(v.content),
    })),
  };
}

const RESULT: Record<ApiDecision["status"], string> = {
  open: "",
  approved: "Approved. The agent is finishing up.",
  changes: "Sent back with your notes.",
  declined: "Declined. The agent stopped.",
};

const ACTION_VERB: Record<string, { yes: string; rule: string; done: string }> = {
  "gmail.send": { yes: "Send email", rule: "It goes out from your Gmail (or Outlook) when you approve. Change anything first.", done: "Sent." },
  "notion.save_page": { yes: "Save to Notion", rule: "Saved as a new page in the team's Notion when you approve.", done: "Saved." },
  "slack.post": { yes: "Post to Slack", rule: "Posted in the channel when you approve. Change the message first if you like.", done: "Posted." },
  "google.save_doc": { yes: "Save the Doc", rule: "Saved as a new Google Doc in the team's Drive when you approve.", done: "Saved." },
  "google.save_sheet": { yes: "Save the Sheet", rule: "Saved as a new Google Sheet in the team's Drive when you approve.", done: "Saved." },
  "calendar.create_event": { yes: "Add to my calendar", rule: "Added to your Google or Outlook calendar, with invites from you, when you approve.", done: "Added." },
};

function actionView(a: DecisionAction, agent: string) {
  const v = ACTION_VERB[a.kind];
  return {
    action: a,
    rule: v?.rule ?? `${agent} asks before anything goes out.`,
    replyHint: "Or say what to change,",
    yes: { label: v?.yes ?? "Approve", result: v?.done ?? RESULT.approved },
    no: { label: "Decline", result: RESULT.declined },
  };
}

export function toDecision(d: ApiDecision): Decision {
  const agent = d.from ?? "Agent";
  const p = d.payload ?? {};
  const action: DecisionAction | undefined =
    typeof p.action === "string" ? { kind: p.action, args: (p.args as Record<string, unknown>) ?? {}, done: p.done as string | undefined, link: p.link as string | undefined } : undefined;
  const question = d.kind === "question" || d.kind === "choice";
  return {
    id: d.id,
    kind: d.kind === "choice" ? "question" : d.kind,
    from: { kind: "agent", name: agent },
    time: clock(d.createdAt),
    projectId: d.projectId ?? "",
    project: d.projectName ?? "Workspace",
    task: d.taskTitle ?? "",
    taskId: d.taskId ?? undefined,
    title: d.title,
    ask: d.title,
    why: d.why,
    ...(question
      ? {
          // A question: they type the answer; skipping lets the agent use its judgment.
          rule: `${agent} is waiting for your answer.`,
          replyHint: "Type your answer,",
          no: { label: "Skip", result: "Skipped. The agent will use its judgment." },
        }
      : {
          rule: "Agents ask before anything goes out.",
          replyHint: "Or say what to change,",
          yes: { label: "Approve", result: RESULT.approved },
          no: { label: "Decline", result: RESULT.declined },
        }),
    ...(action ? actionView(action, agent) : {}),
  };
}

export function decisionResult(d: ApiDecision): string | undefined {
  if (d.kind === "question" && d.status === "changes") return `Answered: “${d.result ?? ""}”`;
  if (d.kind === "question" && d.status === "declined") return "Skipped. The agent will use its judgment.";
  return d.status === "open" ? undefined : d.result ? `${RESULT[d.status]} “${d.result}”` : RESULT[d.status];
}

/** One item in your inbox: something someone (or an agent) did that involves you. */
export type ApiNotification = {
  id: string;
  kind: "assigned" | "mentioned" | "commented" | "completed" | "replied" | "due_soon" | "overdue" | "due_today" | "urgent" | "stalled";
  actor: ApiOwner;
  projectId: string;
  project: string;
  taskId: string | null;
  /** The comment or chat message it's about. */
  messageId: string | null;
  taskKey: string | null;
  task: string | null;
  snippet: string;
  readAt: string | null;
  createdAt: string;
};
export type InboxPatch = { ids?: string[]; all?: boolean; read?: boolean; archived?: boolean };

/** One person or agent in the team view. Counts are the last 30 days. */
export type ApiTeamMember = {
  kind: "person" | "agent";
  id: string;
  name: string;
  title?: string;
  role?: string;
  avatarVersion?: string;
  platform?: AgentPlatform | "";
  paused?: boolean;
  finished: number;
  open: number;
  overdue: number;
  /** Tasks finished per week, oldest first, ending this week. */
  trend: number[];
  agent?: ApiAgentStats;
  answered: number;
  avgAnswerMs: number;
};
