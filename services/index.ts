/**
 * Services: one plain async function per API call, returning the UI's own
 * types. Hooks call these; components never call fetch themselves.
 */
import { request } from "./http";
import {
  toComment,
  toDecision,
  toISODate,
  toOutput,
  toProject,
  toStep,
  toTask,
  decisionResult,
  type AgentPatch,
  type ApiNotification,
  type InboxPatch,
  type ApiAgent,
  type ApiDecision,
  type ApiMessage,
  type ApiOwner,
  type ApiProject,
  type ApiRun,
  type ApiStep,
  type ApiTask,
  type ApiTaskDetail,
  type ApiTeamMember,
  type ApiUser,
  type ApiMember,
  type ApiInvite,
  type ApiRole,
  type ApiSentInvite,
  type ApiDraft,
  type ApiBlock,
  type ApiKnowledge,
  type ApiKnowledgeItem,
  type ApiAgentActivity,
  type AgentPlatform,
  type ApiConnection,
  type ApiDelivery,
  type ApiNewTask,
  type ApiOutput,
  type ApiActivity,
  type ApiNote,
  type ApiTaskChip,
  type ApiTaskSuggestion,
} from "@/lib/api/types";
import type { Task } from "@/lib/types";
import type { OutputContent } from "@/lib/outputs";
import type { Step } from "@/lib/agent-steps";
import type { Priority, TaskStatus } from "@/components/ui/status";

export { ApiError } from "./http";

const e = encodeURIComponent;

export type UiTask = ReturnType<typeof toTask>;
export type UiProject = ReturnType<typeof toProject>;

/** Approving an MCP app that signs in with OAuth. */
export const oauthService = {
  client: (id: string) => request<{ client_id: string; client_name: string; redirect_uris: string[] }>(`oauth/clients/${e(id)}`),
  authorize: (body: {
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: string;
    agentId?: string;
    agentName?: string;
    agentPlatform?: string;
    instructions?: string;
  }) => request<{ code: string; agentId: string }>("oauth/authorize", { method: "POST", body }),
};

/** People and agents side by side. */
export const teamService = {
  team: () => request<{ members: ApiTeamMember[]; weeks: number }>("team"),
};

export const workspaceService = {
  me: () => request<{ user: ApiUser; workspaceId: string }>("me"),
  agents: () => request<{ agents: ApiAgent[] }>("agents").then((r) => r.agents),
  members: () => request<{ members: ApiMember[] }>("members").then((r) => r.members),
};

export const agentService = {
  /** Agents with what they're doing, plus the workspace's ask-first rules. */
  activity: () => request<{ agents: ApiAgentActivity[]; rules: string[] }>("agents/activity"),
  update: (id: string, patch: AgentPatch) =>
    request<ApiAgent>(`agents/${e(id)}`, { method: "PATCH", body: patch }),
  create: (agent: { name: string; job: string; color?: string; icon?: string }) => request<ApiAgent>("agents", { method: "POST", body: agent }),
  remove: (id: string) => request<void>(`agents/${e(id)}`, { method: "DELETE" }),
  permissions: (id: string) => request<{ actions: AgentPermission[] }>(`agents/${e(id)}/permissions`).then((r) => r.actions),
  setPermission: (id: string, action: string, level: AgentPermission["level"]) =>
    request<void>(`agents/${e(id)}/permissions`, { method: "PUT", body: { action, level } }),
  pauseAll: (paused: boolean) => request<void>("agents/pause", { method: "POST", body: { paused } }),
  setRules: (rules: string[]) => request<{ rules: string[] }>("agents/rules", { method: "PUT", body: { rules } }),
  /** Connect an agent that runs elsewhere. The answer has its key, shown once. */
  connect: (a: { name: string; job: string; platform: AgentPlatform; webhookUrl?: string; color?: string; icon?: string; instructions?: string; approval?: string[] }) =>
    request<ApiConnection>("agents/connect", { method: "POST", body: a }),
  connection: (id: string) => request<ApiConnection>(`agents/${e(id)}/connection`),
  updateConnection: (id: string, patch: { webhookUrl?: string; platform?: AgentPlatform }) =>
    request<ApiConnection>(`agents/${e(id)}/connection`, { method: "PATCH", body: patch }),
  rotateKey: (id: string, secret = false) => request<ApiConnection>(`agents/${e(id)}/rotate`, { method: "POST", body: { secret } }),
  testWebhook: (id: string) => request<{ ok: boolean; status: number; ms: number; error?: string }>(`agents/${e(id)}/test`, { method: "POST", body: {} }),
  deliveries: (id: string) => request<{ deliveries: ApiDelivery[] }>(`agents/${e(id)}/deliveries`).then((r) => r.deliveries),
};

/** What agents know about the organization. */
export const knowledgeService = {
  get: () => request<ApiKnowledge>("knowledge"),
  setProfile: (p: { about?: string; voice?: string }) => request<ApiKnowledge>("knowledge", { method: "PATCH", body: p }),
  addLink: (url: string, title?: string) => request<ApiKnowledgeItem>("knowledge", { method: "POST", body: { kind: "link", url, title } }),
  addDoc: (title: string, body: string) => request<ApiKnowledgeItem>("knowledge", { method: "POST", body: { kind: "doc", title, body } }),
  refresh: (id: string) => request<ApiKnowledgeItem>(`knowledge/${e(id)}/refresh`, { method: "POST", body: {} }),
  remove: (id: string) => request<void>(`knowledge/${e(id)}`, { method: "DELETE" }),
};

/** The blocks on a project page. Ids are made in the browser, so edits show at once. */
export const blockService = {
  create: (projectId: string, b: { id: string; type: string; position: number; props?: Record<string, unknown> }) =>
    request<ApiBlock>(`projects/${e(projectId)}/blocks`, { method: "POST", body: { ...b, props: b.props ?? {} } }),
  update: (id: string, props: Record<string, unknown>) => request<void>(`blocks/${e(id)}`, { method: "PATCH", body: { props } }),
  remove: (id: string) => request<void>(`blocks/${e(id)}`, { method: "DELETE" }),
  order: (projectId: string, ids: string[]) => request<void>(`projects/${e(projectId)}/blocks/order`, { method: "PUT", body: { ids } }),
};

export const memberService = {
  setRole: (id: string, role: ApiRole) => request<void>(`members/${e(id)}`, { method: "PATCH", body: { role } }),
  remove: (id: string) => request<void>(`members/${e(id)}`, { method: "DELETE" }),
  invites: () => request<{ invites: ApiInvite[] }>("invites").then((r) => r.invites),
  /** projectId: for a guest, the project they get when they accept. */
  invite: (emails: string[], role: ApiRole, projectId?: string) =>
    request<{ invites: ApiSentInvite[]; alreadyMembers: string[] }>("invites", { method: "POST", body: { emails, role, projectId } }),
  resend: (id: string) => request<ApiSentInvite>(`invites/${e(id)}/resend`, { method: "POST", body: {} }),
  setInviteRole: (id: string, role: ApiRole) => request<void>(`invites/${e(id)}`, { method: "PATCH", body: { role } }),
  cancel: (id: string) => request<void>(`invites/${e(id)}`, { method: "DELETE" }),
};

export const projectService = {
  /** Ask the planner for a plan. Slow on a local model (up to a minute or so). */
  draft: (goal: string, due?: string, signal?: AbortSignal) => request<ApiDraft>("projects/draft", { method: "POST", body: { goal, due }, signal }),
  create: (p: { name: string; summary?: string; color?: string; due?: string; tasks?: ApiNewTask[]; start?: boolean }) =>
    request<{ project: ApiProject; started: number }>("projects", { method: "POST", body: p }).then((r) => ({ project: toProject(r.project), started: r.started })),
  list: () => request<{ projects: ApiProject[] }>("projects").then((r) => (r.projects ?? []).map(toProject)),
  get: (id: string) =>
    request<{ project: ApiProject; tasks: ApiTask[]; blocks?: ApiBlock[] }>(`projects/${e(id)}`).then((r) => ({
      project: toProject(r.project),
      tasks: (r.tasks ?? []).map(toTask),
      blocks: r.blocks ?? [],
    })),
  update: (
    id: string,
    patch: {
      name?: string;
      color?: string;
      status?: string;
      due?: Date | string;
      properties?: { id: string; name: string; value: string }[];
      statuses?: { id: string; name: string; kind: TaskStatus }[];
      archived?: boolean;
    },
  ) =>
    request<ApiProject>(`projects/${e(id)}`, {
      method: "PATCH",
      body: { ...patch, due: patch.due === undefined ? undefined : toISODate(patch.due) },
    }).then(toProject),
};

/** What the UI may change on a task, in UI terms. */
export type TaskChange = {
  title?: string;
  status?: TaskStatus;
  /** One of the project's statuses (with `status` set to its kind). */
  statusId?: string;
  priority?: Priority;
  due?: Date | string | null;
  start?: Date | string | null;
  /** "HH:MM" on the due date, or null for the whole day. */
  dueTime?: string | null;
  /** Minutes; null clears it. */
  duration?: number | null;
  label?: string;
  owner?: ApiOwner;
  helpers?: ApiOwner[];
};

export const taskService = {
  create: (projectId: string, title: string, agentId?: string) =>
    request<ApiTask>(`projects/${e(projectId)}/tasks`, { method: "POST", body: { title, agentId } }).then(toTask),
  update: (id: string, c: TaskChange) =>
    request<ApiTask>(`tasks/${e(id)}`, {
      method: "PATCH",
      body: {
        ...c,
        due: c.due === undefined ? undefined : c.due === null ? "" : toISODate(c.due),
        start: c.start === undefined ? undefined : c.start === null ? "" : toISODate(c.start),
        dueTime: c.dueTime === undefined ? undefined : (c.dueTime ?? ""),
        duration: c.duration === undefined ? undefined : (c.duration ?? 0),
      },
    }).then(toTask),
  remove: (id: string) => request<void>(`tasks/${e(id)}`, { method: "DELETE" }),
  /** Send the task back to its agent with what to change; opens it again if it was closed. */
  askForChanges: (id: string, note: string, agentId?: string) =>
    request<{ task: ApiTask }>(`tasks/${e(id)}/changes`, { method: "POST", body: { note, agentId } }),
  detail: (id: string) =>
    request<ApiTaskDetail>(`tasks/${e(id)}`).then((r) => ({
      task: toTask(r.task),
      steps: (r.steps ?? []).map(toStep),
      outputs: (r.outputs ?? []).map(toOutput),
      comments: (r.comments ?? []).map(toComment),
      timeline: r.timeline ?? { events: [], runs: [] },
    })),
  saveSteps: (id: string, steps: Step[]) =>
    request<{ steps: ApiStep[] }>(`tasks/${e(id)}/steps`, {
      method: "PUT",
      body: { steps: steps.filter((s) => s.state !== "done").map((s) => ({ title: s.title, needsApproval: !!s.needsApproval, agentId: s.agentId })) },
    }).then((r) => (r.steps ?? []).map(toStep)),
  comment: (id: string, body: string) => request<ApiMessage>(`tasks/${e(id)}/comments`, { method: "POST", body: { body } }).then(toComment),
  /** Change your own comment (or chat message). */
  editMessage: (messageId: string, body: string) => request<ApiMessage>(`messages/${e(messageId)}`, { method: "PATCH", body: { body } }).then(toComment),
  /** Take back your own comment; an admin can remove anyone's. */
  deleteMessage: (messageId: string) => request<void>(`messages/${e(messageId)}`, { method: "DELETE" }),
  /** Remove a piece of work you added (an admin can remove any). */
  deleteOutput: (id: string, outputId: string) =>
    request<{ outputs: ApiOutput[] }>(`tasks/${e(id)}/outputs/${e(outputId)}`, { method: "DELETE" }).then((r) => (r.outputs ?? []).map(toOutput)),
  /** `create` adds a new piece of work; a title that's taken gets a number after it ("Checklist 2"). */
  saveOutput: (id: string, o: { title: string; content: OutputContent; note?: string; newVersion?: boolean; create?: boolean }) =>
    request<{ outputs: ApiOutput[] }>(`tasks/${e(id)}/outputs`, {
      method: "POST",
      body: { title: o.title, kind: o.content.kind, content: o.content, note: o.note, newVersion: o.newVersion, create: o.create },
    }).then((r) => (r.outputs ?? []).map(toOutput)),
  run: (id: string) => request<ApiRun>(`tasks/${e(id)}/run`, { method: "POST", body: {} }),
  /** For a tool someone runs by hand: start, add what it made, or finish. */
  relay: (id: string, body: { action: "start" | "output" | "done"; content?: string; url?: string; title?: string; text?: string }) =>
    request<{ ok: boolean }>(`tasks/${e(id)}/relay`, { method: "POST", body }),
};

export const activityService = {
  /** Newest first; pass the last entry's time for the page before it. */
  list: (projectId: string, before?: string) =>
    request<{ activity: ApiActivity[] }>(`projects/${e(projectId)}/activity${before ? `?before=${encodeURIComponent(before)}` : ""}`).then((r) => r.activity ?? []),
};

export const noteService = {
  list: () => request<{ notes: ApiNote[] }>("notes").then((r) => r.notes ?? []),
  get: (id: string) => request<ApiNote>(`notes/${e(id)}`),
  create: (title = "") => request<ApiNote>("notes", { method: "POST", body: { title } }),
  update: (id: string, patch: { title?: string; shared?: boolean; content?: unknown }) => request<ApiNote>(`notes/${e(id)}`, { method: "PATCH", body: patch }),
  remove: (id: string) => request<void>(`notes/${e(id)}`, { method: "DELETE" }),
  /** Which lines of these blocks read like tasks, each with a task filled in. */
  suggest: (id: string, blocks: { id: string; text: string }[]) =>
    request<{ suggestions: ApiTaskSuggestion[] }>(`notes/${e(id)}/suggest`, { method: "POST", body: { blocks } }).then((r) => r.suggestions ?? []),
};

export const taskLookupService = {
  search: (q: string) => request<{ tasks: ApiTaskChip[] }>(`tasks?q=${encodeURIComponent(q || " ")}`).then((r) => r.tasks ?? []),
  byKeys: (keys: string[]) => request<{ tasks: ApiTaskChip[] }>(`tasks?keys=${encodeURIComponent(keys.join(","))}`).then((r) => r.tasks ?? []),
};

export const chatService = {
  list: (projectId: string) => request<{ messages: ApiMessage[] }>(`projects/${e(projectId)}/messages`).then((r) => (r.messages ?? []).map(toComment)),
  send: (projectId: string, body: string) =>
    request<ApiMessage>(`projects/${e(projectId)}/messages`, { method: "POST", body: { body } }).then(toComment),
};

export const decisionService = {
  /** Open decisions plus ones answered recently (so the list can show what you just did). */
  list: () =>
    request<{ decisions: ApiDecision[] }>("decisions?all=1").then((r) => {
      const dayAgo = Date.now() - 24 * 3600_000;
      const recent = (r.decisions ?? []).filter((d) => d.status === "open" || new Date(d.createdAt).getTime() > dayAgo);
      return {
        decisions: recent.map(toDecision),
        resolved: Object.fromEntries(recent.filter((d) => d.status !== "open").map((d) => [d.id, decisionResult(d)!])) as Record<string, string>,
        openCount: recent.filter((d) => d.status === "open").length,
      };
    }),
  /** args: a person's changes to a tool action (the email's text, say), used when approving. */
  resolve: (id: string, answer: "approved" | "changes" | "declined", note?: string, args?: Record<string, unknown>) =>
    request<ApiDecision>(`decisions/${e(id)}/resolve`, { method: "POST", body: { answer, note, args } }),
};

export type { Task };

export type BlockRun = { id: string; status: "queued" | "running" | "done" | "failed" | "waiting" | "canceled"; runAt: string; finishedAt: string; result: string | null; error: string | null };

/** Agent blocks: run one now, and see its latest runs and next scheduled run. */
export const blockRunService = {
  run: (blockId: string) => request<{ status: string }>(`blocks/${e(blockId)}/run`, { method: "POST", body: {} }),
  runs: (blockId: string) => request<{ runs: BlockRun[]; nextRunAt: string | null }>(`blocks/${e(blockId)}/runs`),
};

export type Usage = {
  month: string;
  tz: string;
  days: { date: string; runs: number }[];
  runs: number;
  failed: number;
  inputTokens: number;
  outputTokens: number;
  byAgent: { agentId: string; name: string; runs: number; tokens: number }[];
  members: number;
  guests: number;
  files: number;
  storageBytes: number;
  projects: number;
};

/** This month's agent runs and what the workspace stores. */
export type ToolProvider = "google" | "slack" | "gmail" | "github" | "calendar" | "microsoft" | "notion";

/** A Notion page shared with Squircle. */
export type NotionPage = { id: string; title: string; url: string; icon?: string; edited: string };
/** personal: someone's own account (their Gmail), visible only to them. */
export type ApiIntegration = { provider: ToolProvider; personal: boolean; account: string; connectedBy: ApiOwner; connectedAt: string };
/** One thing an agent can do in a tool, and how freely it may. */
export type AgentPermission = {
  id: string;
  tool: ToolProvider;
  label: string;
  sub: string;
  level: "never" | "ask" | "auto";
  /** A workspace rule keeps it at "ask" at most. */
  locked: boolean;
  connected: boolean;
  personal: boolean;
};
export type DriveFile = { id: string; name: string; mimeType: string; modifiedTime: string; size?: string; webViewLink: string; iconLink: string };
export type SlackChannel = { id: string; name: string; private: boolean; member: boolean };

export const integrationService = {
  list: () =>
    request<{
      integrations: ApiIntegration[];
      available: ToolProvider[];
      personal: ToolProvider[];
      /** An install waiting for an organization owner to approve it. */
      requests?: { github?: { login: string; createdAt: string } };
    }>("integrations"),
  /** mode "link": sign in to link a GitHub installation that already exists, instead of installing. */
  start: (p: ToolProvider, mode?: "link") => request<{ url: string }>(`integrations/${p}/start`, { method: "POST", body: mode ? { mode } : {} }),
  /** Pick which GitHub account to link when the app is installed on more than one. */
  chooseGitHub: (token: string, installationId: number) =>
    request<{ account: string }>("integrations/github/choose", { method: "POST", body: { token, installationId } }),
  disconnect: (p: ToolProvider) => request<void>(`integrations/${p}`, { method: "DELETE" }),
  channels: () => request<{ channels: SlackChannel[] }>("integrations/slack/channels").then((r) => r.channels),
  driveFiles: (q: string) => request<{ files: DriveFile[] }>(`integrations/google/files${q ? `?q=${e(q)}` : ""}`).then((r) => r.files),
  importDrive: (blockId: string, fileId: string) => request<ApiFile>(`blocks/${e(blockId)}/files/drive`, { method: "POST", body: { fileId } }),
  toGmail: (taskId: string, mail: { to: string; cc: string; subject: string; html?: string; body?: string; outputId?: string; draft?: boolean; via?: "gmail" | "outlook" }) =>
    request<{ sent?: number; url?: string }>(`tasks/${e(taskId)}/share/gmail`, { method: "POST", body: mail }),
  toMicrosoft: (taskId: string, outputId: string) => request<{ url: string; app: "Word" | "Excel" }>(`tasks/${e(taskId)}/share/microsoft`, { method: "POST", body: { outputId } }),
  toNotion: (taskId: string, outputId: string, parent: string) => request<{ url: string }>(`tasks/${e(taskId)}/share/notion`, { method: "POST", body: { outputId, parent } }),
  notionPages: (q: string) => request<{ pages: NotionPage[] }>(`integrations/notion/pages${q ? `?q=${e(q)}` : ""}`).then((r) => r.pages),
  importNotion: (blockId: string, pageId: string) => request<ApiFile>(`blocks/${e(blockId)}/files/notion`, { method: "POST", body: { pageId } }),
  toSheets: (taskId: string, outputId: string) => request<{ url: string }>(`tasks/${e(taskId)}/share/google-sheets`, { method: "POST", body: { outputId } }),
  toDocs: (taskId: string, outputId?: string) => request<{ url: string }>(`tasks/${e(taskId)}/share/google-docs`, { method: "POST", body: { outputId } }),
  toSlack: (taskId: string, channel: string, note: string, outputId?: string) =>
    request<{ url: string }>(`tasks/${e(taskId)}/share/slack`, { method: "POST", body: { channel, note, outputId } }),
};

/** GitHub code work: a project's repository, and a task's branch, diff and pull request. */
export type ProjectRepo = { projectId: string; repo: string; defaultBranch: string; actionsRunner: boolean; workflowFile: string; connectedAt: string };
export type ProjectRepoState = { available: boolean; installed: boolean; account: string; manageUrl?: string; repo: ProjectRepo | null; workflow: string };
export type GitHubRepo = { fullName: string; defaultBranch: string; private: boolean; url: string; description: string; pushedAt: string };
export type FileChange = { filename: string; previousFilename?: string; status: string; additions: number; deletions: number; patch: string };
export type CodeCommit = { sha: string; message: string; author: string; at: string };
export type CodeCheck = { name: string; status: string; conclusion: string; url: string };
export type ReviewComment = { id: string; author: string; body: string; state?: string; path?: string; line?: number; url: string; at: string };
export type TaskCode = {
  repo: ProjectRepo | null;
  code: { taskId: string; repo: string; branch: string; base: string; prNumber: number | null; prUrl: string; prState: string; runner: "agent" | "actions"; dispatchedAt: string | null } | null;
  compare: { ahead: number; behind: number; headSha: string; commits: CodeCommit[]; files: FileChange[]; additions: number; deletions: number; url: string } | null;
  pr: { number: number; title: string; url: string; state: "open" | "draft" | "closed" | "merged"; headSha: string; author: string; checks: CodeCheck[]; reviews: ReviewComment[] } | null;
  /** Whether the task changes code: null while its agent decides. */
  changesCode: boolean | null;
  problem?: string;
};

export const codeService = {
  repoState: (projectId: string) => request<ProjectRepoState>(`projects/${e(projectId)}/repo`),
  repos: () => request<{ repos: GitHubRepo[] }>("integrations/github/repos").then((r) => r.repos),
  link: (projectId: string, body: { repo: string; actionsRunner: boolean; workflowFile?: string }) =>
    request<ProjectRepo>(`projects/${e(projectId)}/repo`, { method: "PUT", body }),
  unlink: (projectId: string) => request<void>(`projects/${e(projectId)}/repo`, { method: "DELETE" }),
  task: (taskId: string) => request<TaskCode>(`tasks/${e(taskId)}/code`),
  setChangesCode: (taskId: string, changesCode: boolean | null) => request<unknown>(`tasks/${e(taskId)}/code`, { method: "PATCH", body: { changesCode } }),
  dispatch: (taskId: string) => request<{ ok: boolean; branch: string; runs: string }>(`tasks/${e(taskId)}/code/dispatch`, { method: "POST", body: {} }),
  feedback: (taskId: string, ids: string[]) => request<{ sent: number }>(`tasks/${e(taskId)}/code/feedback`, { method: "POST", body: { ids } }),
};

export type PlanId = "free" | "starter" | "pro" | "business";
export type Billing = {
  billing: { plan: PlanId; status: string; renewsAt: string | null; cancels: boolean };
  enabled: boolean;
  canManage: boolean;
  hasCustomer: boolean;
  plans: { id: PlanId; name: string; price: number; currency: string; blurb: string }[];
};

export const billingService = {
  get: () => request<Billing>("billing"),
  checkout: (plan: PlanId) => request<{ url?: string; changed?: boolean }>("billing/checkout", { method: "POST", body: { plan } }),
  sync: (sessionId: string) => request<{ billing: Billing["billing"] }>("billing/sync", { method: "POST", body: { sessionId } }),
  portal: () => request<{ url: string }>("billing/portal", { method: "POST", body: {} }),
};

/** What a plan includes. -1 means no limit. */
export type PlanLimits = { runs: number; people: number; guests: number; projects: number; agents: number; storageBytes: number; moreTools: boolean; code: boolean };
/** How much of each limited thing the workspace has. Open invites hold a place. */
export type PlanCounts = { plan: string; runs: number; people: number; guests: number; invitedPeople: number; invitedGuests: number; projects: number; agents: number; storageBytes: number };

export const usageService = {
  /** `counts` and `limits` come only from servers with billing set up; without it nothing is limited. */
  get: () => request<{ usage: Usage; model: string; counts?: PlanCounts; limits?: PlanLimits }>("usage"),
};

export type ApiFile = {
  id: string;
  projectId: string;
  blockId: string;
  name: string;
  mime: string;
  size: number;
  addedBy: ApiOwner;
  createdAt: string;
};

/** Where a file's bytes are served (through our server, never the API directly). */
export const fileUrl = (id: string, download = false) => `/api/files/${e(id)}${download ? "?download=1" : ""}`;

/** Files on a Files block. Uploads stream through their own route and report progress. */
export const fileService = {
  list: (blockId: string) => request<{ files: ApiFile[] }>(`blocks/${e(blockId)}/files`).then((r) => r.files),
  remove: (id: string) => request<void>(`files/${e(id)}`, { method: "DELETE" }),
  restore: (id: string) => request<ApiFile>(`files/${e(id)}/restore`, { method: "POST", body: {} }),
  upload: (blockId: string, file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal) =>
    new Promise<ApiFile>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `/api/blocks/${e(blockId)}/files`);
      xhr.setRequestHeader("X-File-Name", e(file.name));
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.upload.onprogress = (ev) => ev.lengthComputable && onProgress?.(ev.loaded / ev.total);
      xhr.onload = () => {
        let data: { error?: { message?: string } } & Partial<ApiFile> = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data as ApiFile);
        else reject(new Error(data.error?.message ?? "That upload didn't work. Try again."));
      };
      xhr.onerror = () => reject(new Error("The upload stopped. Check your connection and try again."));
      xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
      signal?.addEventListener("abort", () => xhr.abort());
      xhr.send(file);
    }),
};

type EventBody = { title: string; date: string; start: string; end: string; projectId?: string | null; location?: string; guests: string[]; repeat?: "weekly" | null };
const eventBody = (e: EventBody): EventBody => ({
  title: e.title,
  date: e.date,
  start: e.start,
  end: e.end,
  projectId: e.projectId || null,
  location: e.location ?? "",
  guests: e.guests,
  repeat: e.repeat === "weekly" ? "weekly" : null,
});

/** The calendar: events, dated tasks and scheduled agent runs, plus event changes. */
/** An event on your own Google or Outlook calendar, shown to you only. */
export type MyCalEvent = {
  id: string;
  source: "google" | "outlook";
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  date?: string;
  endDate?: string;
  location?: string;
  link?: string;
  meet?: string;
  free?: boolean;
};

export const calendarService = {
  /** Your connected calendars' events (read live, never stored). */
  mine: (from: string, to: string) =>
    request<{ events: MyCalEvent[]; sources: string[]; problems: string[] }>(`me/calendar?from=${e(from)}&to=${e(to)}`),
  get: (from: string, to: string) =>
    request<import("@/lib/calendar-data").CalendarData>(`calendar?from=${e(from)}&to=${e(to)}`).then((d) => ({
      events: (d.events ?? []).map((x) => ({ ...x, projectId: x.projectId ?? undefined, repeat: x.repeat ?? undefined })),
      tasks: d.tasks ?? [],
      runs: d.runs ?? [],
    })),
  createEvent: (ev: EventBody) => request<unknown>("events", { method: "POST", body: eventBody(ev) }),
  updateEvent: (id: string, ev: EventBody) => request<unknown>(`events/${e(id)}`, { method: "PATCH", body: eventBody(ev) }),
  deleteEvent: (id: string) => request<void>(`events/${e(id)}`, { method: "DELETE" }),
};

/** Your inbox in this workspace. */
export const inboxService = {
  list: () => request<{ items: ApiNotification[]; unread: number }>("inbox"),
  update: (patch: InboxPatch) => request<void>("inbox", { method: "PATCH", body: patch }),
};

/** Guests who can open a project (members and admins see every project). */
export const projectGuestService = {
  list: (projectId: string) => request<{ guests: (ApiUser & { addedAt: string })[] }>(`projects/${e(projectId)}/guests`).then((r) => r.guests),
  add: (projectId: string, userId: string) => request<void>(`projects/${e(projectId)}/guests`, { method: "POST", body: { userId } }),
  remove: (projectId: string, userId: string) => request<void>(`projects/${e(projectId)}/guests/${e(userId)}`, { method: "DELETE" }),
};
