"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { ShieldCheck } from "@/components/ui/icons";
import { AgentMark } from "@/components/ui/identity";
import { Button } from "@/components/ui/button";
import { MarkTile, TOOLS } from "@/components/settings/integrations";
import { useConnect, useIntegrations } from "@/hooks/api/use-integrations";
import { useAgents } from "@/hooks/api/use-workspace";
import type { ToolProvider } from "@/services";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";

const SHORT: Record<ToolProvider, string> = { gmail: "Gmail", google: "Drive", slack: "Slack", github: "GitHub", calendar: "Calendar", microsoft: "Microsoft 365", notion: "Notion" };

/** Which tools each starter agent is allowed to use (mirrors the API's starter teams). */
const USES: Record<string, ToolProvider[]> = {
  Writer: ["gmail", "google"],
  Social: ["google"],
  Planner: ["slack", "google"],
  Research: ["google"],
  Ops: ["slack", "gmail"],
  Recruiter: ["gmail", "google"],
  Analyst: ["google"],
  Fundraising: ["gmail", "google"],
  Code: [],
};

/** Onboarding: connect tools now (each is optional). Connecting leaves and comes back here. */
export function OnboardingTools() {
  const { data, isPending } = useIntegrations();
  const connect = useConnect("/onboarding");
  const params = useSearchParams();
  const router = useRouter();

  // Back from the tool: say how it went, then tidy the address.
  useEffect(() => {
    const connected = params.get("connected") as ToolProvider | null;
    const error = params.get("error");
    if (!connected && !error) return;
    if (connected && TOOLS[connected]) toast.success(`${TOOLS[connected].name} connected`);
    else if (error) toast.error(error === "cancelled" ? "You cancelled before allowing access." : "That didn't connect. Try again, or skip for now.");
    router.replace("/onboarding?step=tools", { scroll: false });
  }, [params, router]);

  if (isPending) return <SkeletonRows count={4} lead="icon" lines={2} label="Loading tools" />;
  const offered = (data?.available ?? []).filter((p) => TOOLS[p]);
  const personal = new Set(data?.personal ?? []);
  const connected = new Set((data?.integrations ?? []).map((i) => i.provider));
  if (!offered.length) return <p className="text-muted">No tools are set up on this Squircle server yet. You can skip this step.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="-mx-3 flex flex-col gap-1.5">
        {offered.map((p) => {
          const t = TOOLS[p];
          const on = connected.has(p);
          return (
            <div key={p} className="flex min-h-[72px] items-center gap-4 rounded-[12px] px-3 py-3 transition-colors hover:bg-hover-soft">
              <MarkTile mark={t.mark} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline gap-2">
                  <span className="font-medium">{t.name}</span>
                  <span className="text-[11px] text-faint">{personal.has(p) ? "Your account" : "Workspace"}</span>
                </span>
                <span className="text-pretty text-[12px] leading-relaxed text-muted">{t.what}</span>
              </span>
              {on ? (
                <span className="shrink-0 px-2 text-[12px] text-success-ink">Connected</span>
              ) : (
                <Button variant="soft" size="sm" className="shrink-0" disabled={connect.isPending} onClick={() => connect.mutate(p)}>
                  Connect
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-pretty text-[12px] leading-relaxed text-faint">
        <ShieldCheck size={14} className="mt-0.5 shrink-0" />
        You can connect or remove any of these later in Settings → Connections.
      </p>
    </div>
  );
}

export type TeamChoice = { remove: string[] };

/** Onboarding: the workspace's starter agents. Switching one off removes it when you continue. */
export function OnboardingTeam({ value, onChange }: { value: TeamChoice; onChange: (v: TeamChoice) => void }) {
  const agents = useAgents().data;
  const connected = new Set((useIntegrations().data?.integrations ?? []).map((i) => i.provider));
  if (!agents) return <SkeletonRows count={3} lead="icon" lines={2} label="Loading agents" />;

  return (
    <div className="flex flex-col gap-6">
      <div className="-mx-3 flex flex-col gap-1.5">
        {agents.length === 0 && (
          <p className="px-3 text-faint">No starter agents in this workspace. You can add your own from Agents later, or skip this step.</p>
        )}
        {agents.map((a) => {
          const on = !value.remove.includes(a.id);
          const uses = USES[a.name] ?? [];
          const have = uses.filter((u) => connected.has(u)).map((u) => SHORT[u]);
          const missing = uses.filter((u) => !connected.has(u)).map((u) => SHORT[u]);
          const can = !uses.length
            ? "Drafts and plans in Squircle"
            : have.length
              ? `Can use ${have.join(" and ")}${missing.length ? ` · connect ${missing.join(" or ")} for more` : ""}`
              : `Drafts only for now · connect ${missing.join(" or ")} to let it act`;
          return (
            <div key={a.id} className="flex min-h-[76px] items-center gap-4 rounded-[12px] px-3 py-3 transition-colors hover:bg-hover-soft">
              <motion.span animate={{ opacity: on ? 1 : 0.4 }}>
                <AgentMark size={38} agent={a} />
              </motion.span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-medium">{a.name}</span>
                <span className="text-pretty text-[12px] leading-relaxed text-muted">{a.job}</span>
                <span className={cn("text-pretty text-[12px] leading-relaxed", have.length || !uses.length ? "text-faint" : "text-accent-ink")}>{can}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`Keep ${a.name}`}
                onClick={() => onChange({ remove: on ? [...value.remove, a.id] : value.remove.filter((x) => x !== a.id) })}
                className={cn("flex h-5 w-[34px] shrink-0 items-center rounded-full p-0.5 transition-colors", on ? "bg-accent" : "bg-track")}
              >
                <motion.span animate={{ x: on ? 14 : 0 }} transition={springLayout} className="size-4 rounded-full bg-white" />
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-pretty text-[12px] leading-relaxed text-faint">
        Every agent asks a person before it publishes, emails someone outside the workspace, or spends money. Change what each may do on the Agents page.
      </p>
    </div>
  );
}
