"use client";

import Link from "next/link";
import {
  useAgentPermissions,
  useSetAgentPermission,
} from "@/hooks/api/use-agents";
import { MarkTile, TOOLS } from "@/components/settings/integrations";
import { SelectMenu } from "@/components/settings/settings-ui";
import type { AgentPermission, ToolProvider } from "@/services";
import { cn } from "@/lib/utils";
import { SkeletonFields } from "@/components/ui/skeleton";

const LEVELS: {
  value: AgentPermission["level"];
  label: string;
  hint: string;
}[] = [
  { value: "never", label: "Never", hint: "It won't do this" },
  {
    value: "ask",
    label: "Ask first",
    hint: "You approve each one in Needs you",
  },
  { value: "auto", label: "Automatic", hint: "It does it and tells you" },
];

/**
 * What this agent may do in each connected tool: never, ask a person first,
 * or do it and say so. Workspace rules lock some actions to "ask first".
 */
export function AgentTools({
  agentId,
  admin,
}: {
  agentId: string;
  admin: boolean;
}) {
  const { data, isPending, error } = useAgentPermissions(agentId);
  const set = useSetAgentPermission(agentId);

  if (isPending) return <SkeletonFields count={4} label="Loading tools" />;
  if (error) return <p className="text-faint">{error.message}</p>;
  if (!data?.length) {
    return (
      <p className="text-muted">
        No tools are set up yet.{" "}
        <Link
          href="/settings/connections"
          className="text-accent-ink underline decoration-accent/30 underline-offset-[3px]"
        >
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
                {first.personal
                  ? "as the person who gave it the work"
                  : first.connected
                    ? "connected"
                    : "not connected"}
              </span>
            </div>
            {!first.connected && (
              <Link
                href="/settings/connections"
                className="mb-1 text-[12px] text-accent-ink hover:underline"
              >
                {first.personal
                  ? `Connect your ${t?.name ?? tool} so agents can act as you`
                  : `Connect ${t?.name ?? tool} first`}{" "}
                →
              </Link>
            )}
            {actions.map((a) => (
              <div
                key={a.id}
                className="flex min-h-[52px] flex-wrap items-center gap-x-4 gap-y-1.5 py-1.5"
              >
                <span className="flex min-w-[200px] flex-1 flex-col gap-px">
                  <span>{a.label}</span>
                  <span
                    className={cn(
                      "text-[12px]",
                      a.locked ? "text-accent-ink" : "text-faint",
                    )}
                  >
                    {a.locked ? "Workspace rule: always asks first" : a.sub}
                  </span>
                </span>
                {admin ? (
                  <SelectMenu<AgentPermission["level"]>
                    label={`${a.label}: how freely`}
                    value={a.level}
                    onChange={(level) =>
                      level !== a.level && set.mutate({ action: a.id, level })
                    }
                    options={LEVELS.filter(
                      // Locked by a rule, or a personal tool (done from the approver's account): never automatic.
                      (l) => !((a.locked || a.personal) && l.value === "auto"),
                    )}
                    className={cn(
                      "min-w-[82px]",
                      a.level === "ask" && "text-accent-ink",
                    )}
                  />
                ) : (
                  <span
                    className={cn(
                      "text-[13px]",
                      a.level === "ask" ? "text-accent-ink" : "text-muted",
                    )}
                  >
                    {LEVELS.find((l) => l.value === a.level)?.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      })}
      {!admin && (
        <p className="text-[12px] text-faint">
          Only admins can change what agents may do.
        </p>
      )}
    </div>
  );
}
