"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useAgentPermissions, useSetAgentPermission } from "@/hooks/api/use-agents";
import { MarkTile, TOOLS } from "@/components/settings/integrations";
import type { AgentPermission, ToolProvider } from "@/services";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

const LEVELS: { key: AgentPermission["level"]; label: string }[] = [
  { key: "never", label: "Never" },
  { key: "ask", label: "Ask first" },
  { key: "auto", label: "Automatic" },
];

/**
 * What this agent may do in each connected tool: never, ask a person first,
 * or do it and say so. Workspace rules lock some actions to "ask first".
 */
export function AgentTools({ agentId, admin }: { agentId: string; admin: boolean }) {
  const { data, isPending, error } = useAgentPermissions(agentId);
  const set = useSetAgentPermission(agentId);

  if (isPending) return <p className="text-faint">Loading…</p>;
  if (error) return <p className="text-faint">{error.message}</p>;
  if (!data?.length) {
    return (
      <p className="text-muted">
        No tools are set up yet.{" "}
        <Link href="/settings/connections" className="text-accent-ink underline decoration-accent/30 underline-offset-[3px]">
          Connections
        </Link>
      </p>
    );
  }

  const tools = [...new Set(data.map((a) => a.tool))];
  return (
    <div className="flex flex-col gap-5">
      {tools.map((tool) => {
        const actions = data.filter((a) => a.tool === tool);
        const t = TOOLS[tool as ToolProvider];
        const first = actions[0]!;
        return (
          <div key={tool} className="flex flex-col">
            <div className="mb-1 flex items-center gap-2.5">
              {t && <MarkTile mark={t.mark} size={26} />}
              <span className="font-semibold">{t?.name ?? tool}</span>
              <span className="text-[12px] text-faint">
                {first.personal ? "as the person who gave it the work" : first.connected ? "connected" : "not connected"}
              </span>
            </div>
            {!first.connected && (
              <Link href="/settings/connections" className="mb-1 text-[12px] text-accent-ink hover:underline">
                {first.personal ? `Connect your ${t?.name ?? tool} so agents can act as you` : `Connect ${t?.name ?? tool} first`} →
              </Link>
            )}
            {actions.map((a) => (
              <div key={a.id} className="flex min-h-[52px] flex-wrap items-center gap-x-4 gap-y-1.5 py-1.5">
                <span className="flex min-w-[200px] flex-1 flex-col gap-px">
                  <span>{a.label}</span>
                  <span className={cn("text-[12px]", a.locked ? "text-accent-ink" : "text-faint")}>{a.locked ? "Workspace rule: always asks first" : a.sub}</span>
                </span>
                <div role="radiogroup" aria-label={a.label} className="inline-flex rounded-[9px] bg-hover p-0.5">
                  {LEVELS.map((l) => {
                    const on = a.level === l.key;
                    const blocked = !admin || (a.locked && l.key === "auto");
                    return (
                      <button
                        key={l.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={blocked && !on}
                        onClick={() => !on && !blocked && set.mutate({ action: a.id, level: l.key })}
                        className={cn(
                          "relative h-7 rounded-[7px] px-2.5 text-[12px] transition-colors",
                          on ? (l.key === "ask" ? "font-medium text-accent-ink" : "font-medium text-ink") : blocked ? "text-ghost" : "text-muted hover:text-ink-2",
                        )}
                      >
                        {on && <motion.span layoutId={`lvl-${agentId}-${a.id}`} transition={springLayout} className="absolute inset-0 rounded-[7px] bg-bg" />}
                        <span className="relative">{l.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
      {!admin && <p className="text-[12px] text-faint">Only admins can change what agents may do.</p>}
    </div>
  );
}
