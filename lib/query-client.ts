import { QueryClient, isServer, defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { ApiError } from "@/services/http";

/** Every query key in one place, so invalidation can't drift out of sync. */
export const qk = {
  me: ["me"] as const,
  agents: ["agents"] as const,
  agentActivity: ["agents", "activity"] as const,
  members: ["members"] as const,
  invites: ["invites"] as const,
  knowledge: ["knowledge"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["project", id] as const,
  task: (id: string) => ["task", id] as const,
  chat: (projectId: string) => ["chat", projectId] as const,
  activity: (projectId: string) => ["activity", projectId] as const,
  decisions: ["decisions"] as const,
  inbox: ["inbox"] as const,
  agentPermissions: (id: string) => ["agents", id, "permissions"] as const,
  projectGuests: (id: string) => ["projects", id, "guests"] as const,
  blockRuns: (blockId: string) => ["block-runs", blockId] as const,
  files: (blockId: string) => ["files", blockId] as const,
  calendar: ["calendar"] as const,
  myCalendar: ["calendar", "mine"] as const,
  usage: ["usage"] as const,
  integrations: ["integrations"] as const,
  taskCode: (id: string) => ["task-code", id] as const,
  projectRepo: (id: string) => ["project-repo", id] as const,
  githubRepos: ["integrations", "github", "repos"] as const,
  slackChannels: ["integrations", "slack", "channels"] as const,
  driveFiles: (q: string) => ["integrations", "google", "files", q] as const,
  notionPages: (q: string) => ["integrations", "notion", "pages", q] as const,
  billing: ["billing"] as const,
};

function make() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Live updates keep data fresh, so refetching on every focus isn't needed.
        staleTime: 30_000,
        retry: (count, err) => count < 2 && (!(err instanceof ApiError) || err.retryable),
      },
      mutations: { retry: false },
      dehydrate: {
        // Also send queries still loading on the server, so the browser picks them up.
        shouldDehydrateQuery: (q) => defaultShouldDehydrateQuery(q) || q.state.status === "pending",
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/** A fresh client per server request (never shared between users); one for the whole browser session. */
export function getQueryClient() {
  if (isServer) return make();
  return (browserClient ??= make());
}
