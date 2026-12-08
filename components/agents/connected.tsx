"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict } from "date-fns";
import { CaretDown, Key } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/settings/settings-ui";
import {
  useConnection,
  useDeliveries,
  useRotateKey,
} from "@/hooks/api/use-agents";
import type { AgentPlatform, ApiAgent } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { CodeBlock, CopyField } from "./copy";
import { mcpURL } from "./mcp-setup";
import { isA2A, isMCP, isRelayed, platformOf } from "./platforms";
import { SetupGuide, WebhookField } from "./setup-guide";
import { SkeletonFields } from "@/components/ui/skeleton";

export { PLATFORMS, PlatformMark } from "./platforms";

/** "n8n · seen 2m ago": one line under a connected agent's name. */
export function connectedLine(a: Pick<ApiAgent, "platform" | "lastSeenAt">) {
  const seen = a.lastSeenAt
    ? `seen ${formatDistanceToNowStrict(new Date(a.lastSeenAt), { addSuffix: true })}`
    : "not seen yet";
  return `${platformOf(a.platform).name} · ${seen}`;
}

/* ---------- Connection (on a connected agent's page) ---------- */

export function ConnectionPanel({
  agent,
  admin,
}: {
  agent: ApiAgent;
  admin: boolean;
}) {
  const conn = useConnection(agent.id, admin);
  const deliveries = useDeliveries(agent.id, admin);
  const rotate = useRotateKey(agent.id);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [open, setOpen] = useState<"setup" | "api" | null>(null);
  const c = conn.data;
  const platform = (agent.platform || "custom") as AgentPlatform;
  // Agents on the MCP server pull their work: no webhook, signature or deliveries.
  const mcp = isMCP(platform);
  const a2a = isA2A(platform);
  const relayed = isRelayed(platform);
  // MCP apps and A2A agents pull or send work with their key: no webhook, signature or deliveries.
  const keyOnly = mcp || a2a;

  if (!admin) {
    return (
      <p className="text-muted">
        Runs on {platformOf(platform).name} and reports back here. Only admins
        can see its setup.
      </p>
    );
  }
  if (!c)
    return conn.error ? <p className="text-faint">{conn.error.message}</p> : <SkeletonFields count={3} label="Loading connection" />;

  // A tool someone runs by hand: no key or webhook, just its email address and how it works.
  if (relayed) {
    return (
      <div className="flex flex-col gap-5">
        {c.inboxAddress ? (
          <CopyField
            label="Email address"
            value={c.inboxAddress}
            hint="Forward its work here with the task's key in the subject (like SQ-12)."
          />
        ) : (
          <p className="text-faint">
            Whoever runs it adds its work on the task. Email-in isn&apos;t set
            up on this server yet.
          </p>
        )}
        <Disclosure
          label="How it works"
          open={open === "setup"}
          onToggle={() => setOpen(open === "setup" ? null : "setup")}
        >
          <div className="pb-2 pt-3">
            <SetupGuide
              platform={platform}
              agentId={agent.id}
              agentName={agent.name}
              apiBase={c.apiBase}
              webhookUrl={c.webhookUrl}
              inboxAddress={c.inboxAddress}
            />
          </div>
        </Disclosure>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {!keyOnly && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] text-faint">Webhook address</span>
          <WebhookField
            agentId={agent.id}
            initial={c.webhookUrl}
            placeholder="https://… (empty: it only reports here)"
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-faint">Agent key</span>
          <div className="flex items-center gap-2 rounded-[9px] bg-hover-soft py-1 pl-3 pr-1">
            <Key size={13} className="text-faint" />
            <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-2">
              {c.agent.keyPrefix}…
            </code>
            <Button variant="quiet" size="sm" onClick={() => setConfirm(true)}>
              New key
            </Button>
          </div>
        </div>
        {mcp ? (
          <CopyField label="MCP address" value={mcpURL(c.apiBase)} />
        ) : a2a ? (
          <CopyField
            label="A2A address"
            value={c.apiBase.replace(/\/api\/agent\/v1\/?$/, "") + "/api/a2a"}
          />
        ) : (
          <CopyField label="API address" value={c.apiBase} />
        )}
      </div>

      <AnimatePresence>
        {newKey && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2 rounded-[12px] bg-accent-soft p-3">
              <span className="text-[12px] font-medium text-accent-ink">
                New key. Copy it now: it&apos;s only shown once. The old key has
                stopped working.
              </span>
              <CopyField label="Agent key" value={newKey} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!keyOnly && (
        <>
          <CopyField
            label="Signing secret"
            value={c.webhookSecret}
            secret
            hint="Each webhook's Squircle-Signature is an HMAC-SHA256 of the timestamp and body with this secret."
          />

          <div className="flex flex-col">
            <span className="mb-1 text-[12px] text-faint">Recent webhooks</span>
            {!deliveries.data?.length ? (
              <span className="text-ghost">
                {c.webhookUrl
                  ? "None yet. Give it a task to send it work (tests aren't listed here)."
                  : "Add a webhook address to send it work."}
              </span>
            ) : (
              deliveries.data.slice(0, 8).map((d) => (
                <div
                  key={d.id}
                  className="grid min-h-[32px] items-center gap-3 text-[12px]"
                  style={{ gridTemplateColumns: "8px minmax(0,1fr) auto 64px" }}
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      d.status === "sent"
                        ? "bg-[#12B76A]"
                        : d.status === "failed"
                          ? "bg-[#F04438]"
                          : "bg-[#F79009]",
                    )}
                    title={d.status}
                  />
                  <span className="truncate">
                    <span className="font-medium text-ink-2">{d.event}</span>
                    {d.status === "queued" && d.attempts > 0 && (
                      <span className="text-faint">
                        {" "}
                        · retrying{" "}
                        {formatDistanceToNowStrict(new Date(d.nextAt), {
                          addSuffix: true,
                        })}
                      </span>
                    )}
                    {d.status === "failed" && (
                      <span className="text-faint">
                        {" "}
                        · gave up after {d.attempts} tries
                      </span>
                    )}
                    {d.lastError && d.status !== "sent" && (
                      <span className="text-faint"> · {d.lastError}</span>
                    )}
                  </span>
                  <span className="tabular-nums text-faint">
                    {d.responseCode ?? ""}
                  </span>
                  <span className="text-right tabular-nums text-ghost">
                    {formatDistanceToNowStrict(new Date(d.createdAt), {
                      addSuffix: false,
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </>
      )}

      <div className="flex flex-col">
        <Disclosure
          label={
            a2a
              ? "How to send work"
              : `${mcp ? "Add it to" : "Set it up in"} ${platformOf(platform).name}`
          }
          open={open === "setup"}
          onToggle={() => setOpen(open === "setup" ? null : "setup")}
        >
          <div className="pb-2 pt-3">
            <SetupGuide
              platform={platform}
              agentId={agent.id}
              agentName={agent.name}
              apiBase={c.apiBase}
              agentKey={newKey ?? undefined}
              webhookUrl={c.webhookUrl}
              webhookAbove
            />
          </div>
        </Disclosure>
        {!keyOnly && (
          <Disclosure
            label="API reference"
            open={open === "api"}
            onToggle={() => setOpen(open === "api" ? null : "api")}
          >
            <ApiReference base={c.apiBase} />
          </Disclosure>
        )}
      </div>

      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title="Make a new key?"
        body="The current key stops working straight away. Update the agent with the new one."
        action="Make a new key"
        onConfirm={() =>
          rotate.mutate(false, { onSuccess: (r) => setNewKey(r.key ?? null) })
        }
      />
    </div>
  );
}

function Disclosure({
  label,
  open,
  onToggle,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="-mx-2 flex h-9 items-center justify-between rounded-[9px] px-2 text-left text-[13px] font-medium text-ink-2 transition-colors hover:bg-hover-soft hover:text-ink"
      >
        {label}
        <CaretDown
          size={13}
          className={cn(
            "text-faint transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ApiReference({ base }: { base: string }) {
  const rows: [string, string][] = [
    ["GET /me", "Who this key is"],
    ["GET /tasks", "Tasks assigned to it (add ?all=1 for done ones)"],
    [
      "POST /runs/{runId}/events",
      "Report on work Squircle sent (the webhook has runId)",
    ],
    [
      "POST /tasks/{taskId}/events",
      "Report on an assigned task it picked up itself",
    ],
    ["POST /reports", "Something it did outside any task: {title, text, url}"],
    [
      "POST /approvals",
      "Ask a person first: {title, text, url}; the answer comes as decision.resolved",
    ],
    [
      "GET /decisions/{id}",
      "An approval's answer, for agents without a webhook",
    ],
  ];
  return (
    <div className="flex flex-col gap-3 pb-2 pt-2">
      <div className="flex flex-col">
        {rows.map(([route, what]) => (
          <div
            key={route}
            className="grid min-h-[30px] items-baseline gap-3 py-1 text-[12px]"
            style={{ gridTemplateColumns: "minmax(0,200px) minmax(0,1fr)" }}
          >
            <code className="truncate font-mono text-ink-2">{route}</code>
            <span className="text-muted">{what}</span>
          </div>
        ))}
      </div>
      <p className="text-[12px] text-muted">
        Events are <code className="font-mono">progress</code> (a one-line
        status), <code className="font-mono">step</code>,{" "}
        <code className="font-mono">output</code> (the work: text, Markdown or a
        table), <code className="font-mono">message</code>,{" "}
        <code className="font-mono">approval</code>,{" "}
        <code className="font-mono">done</code> and{" "}
        <code className="font-mono">failed</code>. Webhooks it receives:{" "}
        <code className="font-mono">task.run</code>,{" "}
        <code className="font-mono">decision.resolved</code>,{" "}
        <code className="font-mono">mention</code>,{" "}
        <code className="font-mono">block.run</code> and{" "}
        <code className="font-mono">ping</code>.
      </p>
      <CodeBlock
        code={`curl -X POST ${base}/runs/RUN_ID/events \\
  -H "Authorization: Bearer sqa_…" -H "Content-Type: application/json" \\
  -d '{"type":"output","title":"Launch email","content":"Hi team, …"}'`}
      />
    </div>
  );
}
