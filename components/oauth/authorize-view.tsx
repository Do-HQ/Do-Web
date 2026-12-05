"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { oauthService } from "@/services";
import { useAgents, useIsAdmin, useWorkspaceName } from "@/hooks/api/use-workspace";
import type { AgentPlatform } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/icons";
import { type } from "@/components/ui/page";
import { AgentMark } from "@/components/ui/identity";
import { MCP_PLATFORMS, PlatformMark } from "@/components/agents/platforms";
import { rise, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** A good guess at where an app runs, from the name it registered with. */
function platformFor(name: string): AgentPlatform {
  const n = name.toLowerCase();
  if (n.includes("claude code")) return "claude-code";
  if (n.includes("codex")) return "codex";
  if (n.includes("cursor")) return "cursor";
  return "mcp";
}

/**
 * Approving an MCP app that signed in with OAuth: it joins this workspace as
 * an agent (a new one, or an existing connected agent), and goes back to the
 * app with a one-time code. Only admins can approve, as with connecting.
 */
export function AuthorizeView() {
  const q = useSearchParams();
  const clientId = q.get("client_id") ?? "";
  const redirectUri = q.get("redirect_uri") ?? "";
  const state = q.get("state");
  const challenge = q.get("code_challenge") ?? "";
  const method = q.get("code_challenge_method") ?? "";
  const valid = q.get("response_type") === "code" && !!clientId && !!redirectUri && !!challenge && method === "S256";

  const client = useQuery({ queryKey: ["oauth-client", clientId], queryFn: () => oauthService.client(clientId), enabled: valid, retry: false });
  const workspace = useWorkspaceName();
  const admin = useIsAdmin();
  const agents = (useAgents().data ?? []).filter((a) => a.kind === "external" && MCP_PLATFORMS.includes(a.platform as AgentPlatform));
  const appName = client.data?.client_name || "This app";
  const [pick, setPick] = useState<string>("new");
  const [name, setName] = useState<string | null>(null);
  const agentName = name ?? (client.data?.client_name || "MCP app").slice(0, 40);

  // Back to the app: only to a redirect it registered (checked again by the server).
  const back = (params: Record<string, string>) => {
    const u = new URL(redirectUri);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    if (state) u.searchParams.set("state", state);
    window.location.assign(u.toString());
  };
  const registered = !!client.data?.redirect_uris.includes(redirectUri);
  const approve = useMutation({
    mutationFn: () =>
      oauthService.authorize({
        clientId,
        redirectUri,
        codeChallenge: challenge,
        codeChallengeMethod: method,
        ...(pick === "new" ? { agentName: agentName.trim(), agentPlatform: platformFor(appName) } : { agentId: pick }),
      }),
    onSuccess: (r) => back({ code: r.code }),
  });

  let problem: string | null = null;
  if (!valid) problem = "This sign-in link is missing something. Go back to the app and try connecting again.";
  else if (client.isError) problem = "This app isn't registered with Squircle. Go back to it and connect again.";
  else if (client.data && !registered) problem = "This app asked to return somewhere it didn't register, so it can't connect.";
  else if (!admin) problem = `Only admins of ${workspace || "this workspace"} can connect apps. Ask one of them to connect it.`;

  return (
    <main className="flex min-h-svh flex-1 justify-center px-4 pb-24 pt-12 sm:px-6 sm:pt-24">
      <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="flex w-full max-w-[460px] flex-col gap-8">
        <motion.header variants={rise} className="flex flex-col gap-4">
          <PlatformMark platform={platformFor(appName)} size={40} />
          <h1 className={type.title}>
            {problem ? "Can't connect this app" : `${appName} wants to join ${workspace || "your workspace"} as an agent`}
          </h1>
          {problem ? (
            <p className="text-[15px] leading-relaxed text-muted">{problem}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-[14px] text-ink-2">
              {[
                "See and work on the tasks assigned to it, like a teammate",
                "Post progress, ask questions and hand in work",
                "Ask your team before anything on the ask-first list",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <Check size={14} weight="bold" className="mt-[3px] shrink-0 text-success-ink" />
                  {t}
                </li>
              ))}
            </ul>
          )}
        </motion.header>

        {!problem && client.data && (
          <>
            <motion.section variants={rise} role="radiogroup" aria-label="Which agent" className="-mx-2.5 flex flex-col">
              <span className="mb-1.5 px-2.5 text-[12px] text-faint">It works as</span>
              <Choice on={pick === "new"} onPick={() => setPick("new")}>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="font-medium text-ink">A new agent</span>
                  {pick === "new" && (
                    <input
                      autoFocus
                      value={agentName}
                      maxLength={40}
                      onChange={(e) => setName(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Agent name"
                      className="h-9 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none focus:bg-hover sm:text-[14px]"
                    />
                  )}
                </span>
              </Choice>
              {agents.map((a) => (
                <Choice key={a.id} on={pick === a.id} onPick={() => setPick(a.id)}>
                  <AgentMark size={18} agent={a} />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{a.name}</span>
                </Choice>
              ))}
            </motion.section>

            <motion.footer variants={rise} className="flex flex-col gap-3">
              {approve.isError && <p className="text-[13px] text-[#B42318] dark:text-[#F97066]">{(approve.error as Error).message}</p>}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="lg" onClick={() => back({ error: "access_denied" })}>
                  Cancel
                </Button>
                <Button variant="accent" size="lg" disabled={approve.isPending || (pick === "new" && !agentName.trim())} onClick={() => approve.mutate()}>
                  {approve.isPending ? "Connecting…" : "Allow"}
                </Button>
              </div>
              <p className="text-[12px] text-faint">
                You can disconnect it any time: make a new key on the agent&apos;s page.
              </p>
            </motion.footer>
          </>
        )}
      </motion.div>
    </main>
  );
}

function Choice({ on, onPick, children }: { on: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <div
      role="radio"
      aria-checked={on}
      tabIndex={0}
      onClick={onPick}
      onKeyDown={(e) => (e.key === " " || e.key === "Enter") && (e.preventDefault(), onPick())}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-[12px] px-2.5 py-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
        on ? "bg-selected" : "hover:bg-hover-soft",
      )}
    >
      <span className={cn("mt-[3px] flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px]", on ? "border-accent" : "border-disabled")}>
        {on && <span className="size-2 rounded-full bg-accent" />}
      </span>
      {children}
    </div>
  );
}
