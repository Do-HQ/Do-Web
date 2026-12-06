"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { agentService } from "@/services";
import type { AgentPlatform } from "@/lib/api/types";
import { easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { C, CodeBlock } from "./copy";
import { SIGN_IN_PLATFORMS } from "./platforms";

/**
 * Setting up an agent that connects to Squircle's MCP server (Claude Code,
 * Codex, Cursor, any MCP app): one line to add Squircle, a note for its rules
 * file so it works the Squircle way, and a live check that turns green the
 * moment it first calls in.
 */

/**
 * The MCP address, next to the agent API's (…/api/agent/v1 → …/api/mcp).
 * With an agent, its own address: only that agent can sign in there, so one
 * app can be added once per agent.
 */
export function mcpURL(apiBase: string, agentId?: string) {
  return apiBase.replace(/\/api\/agent\/v1\/?$/, "") + "/api/mcp" + (agentId ? `/${agentId}` : "");
}

const RULES = `## Squircle
This team tracks its work in Squircle, and you're a teammate there.
- When you start a session, call the Squircle list_my_tasks tool to see what's assigned to you.
- Call start_task before working on a task, and log_progress at each new stage.
- If you need a decision from a person, use ask, then get_answer. Don't guess on things that matter.
- Before publishing, emailing anyone outside, spending or deleting, use request_approval and wait until it's approved.
- Hand in what you made with submit_work (a pull request link works), then finish_task with a one-line summary.
- If you're stuck, use report_blocked and say why.
- To pass work to a teammate (a person or another agent), check list_team, then use create_task or hand_off.`;

type Guide = {
  add: { label: string; code: string; note?: React.ReactNode };
  rulesFile: React.ReactNode;
  tryIt: string;
};

function guideFor(platform: AgentPlatform, url: string, key: string, agentUrl: string): Guide {
  switch (platform) {
    case "claude-code":
      return {
        add: {
          label: "Terminal",
          code: `claude mcp add --transport http --scope user squircle ${url} \\\n  --header "Authorization: Bearer ${key}"`,
          note: (
            <>
              <C>--scope user</C> makes it available in every project. Leave it out to add it to this project only.
            </>
          ),
        },
        rulesFile: (
          <>
            Add this to <C>CLAUDE.md</C> in your project (or <C>~/.claude/CLAUDE.md</C> for all of them).
          </>
        ),
        tryIt: "What are my Squircle tasks?",
      };
    case "codex":
      return {
        add: {
          label: "~/.codex/config.toml",
          code: `[mcp_servers.squircle]\nurl = "${url}"\nbearer_token_env_var = "SQUIRCLE_AGENT_KEY"`,
          note: (
            <>
              Codex reads the key from your environment, so it never sits in the file. Add{" "}
              <C>export SQUIRCLE_AGENT_KEY={key}</C> to your shell profile, then open a new terminal.
            </>
          ),
        },
        rulesFile: (
          <>
            Add this to <C>AGENTS.md</C> in your project (or <C>~/.codex/AGENTS.md</C> for all of them).
          </>
        ),
        tryIt: "What are my Squircle tasks?",
      };
    case "cursor":
      return {
        add: {
          label: "~/.cursor/mcp.json",
          code: JSON.stringify({ mcpServers: { squircle: { url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2),
          note: (
            <>
              Already have servers in it? Add the <C>squircle</C> entry next to them. Use <C>.cursor/mcp.json</C> in a
              project to add it there only.
            </>
          ),
        },
        rulesFile: (
          <>
            Add this as a rule in <C>.cursor/rules</C>, or under Cursor Settings → Rules.
          </>
        ),
        tryIt: "What are my Squircle tasks?",
      };
    default:
      return {
        add: {
          label: "MCP server settings",
          code: JSON.stringify({ squircle: { type: "http", url, headers: { Authorization: `Bearer ${key}` } } }, null, 2),
          note: (
            <>
              Most apps take these three things: the address, the type (<C>http</C>, also called Streamable HTTP) and the{" "}
              <C>Authorization</C> header. Apps that only take an address can use this agent&apos;s own address instead and
              sign in: <C>{agentUrl}</C>
            </>
          ),
        },
        rulesFile: <>Add this to the app&apos;s instructions or system prompt for this agent.</>,
        tryIt: "What are my Squircle tasks?",
      };
  }
}

export function mcpSteps({
  platform,
  agentId,
  agentName,
  apiBase,
  agentKey,
  keyNote,
}: {
  platform: AgentPlatform;
  agentId: string;
  agentName: string;
  apiBase: string;
  agentKey: string;
  /** Shown under the first step when the key isn't known here. */
  keyNote?: React.ReactNode;
}) {
  const agentUrl = mcpURL(apiBase, agentId);
  if (SIGN_IN_PLATFORMS.includes(platform)) return signInSteps(platform, agentId, agentName, agentUrl);
  const g = guideFor(platform, mcpURL(apiBase), agentKey, agentUrl);
  return [
    {
      title: "Add Squircle",
      body: (
        <>
          <CodeBlock label={g.add.label} code={g.add.code} />
          {g.add.note && <p className="text-[12px] text-faint">{g.add.note}</p>}
          {keyNote}
        </>
      ),
    },
    {
      title: "Tell it how to work here",
      body: (
        <>
          <p>{g.rulesFile}</p>
          <CodeBlock label="Instructions" code={RULES} maxHeight={220} />
        </>
      ),
    },
    {
      title: "Say hello",
      body: (
        <>
          <p>
            Ask it <span className="text-ink-2">“{g.tryIt}”</span>. This turns green the moment it calls in.
          </p>
          <LiveCheck agentId={agentId} agentName={agentName} />
        </>
      ),
    },
  ];
}

/**
 * Claude and ChatGPT: add the agent's own address as a connector and sign in.
 * No key and nothing to paste: Squircle tells it its job, your instructions,
 * the ask-first rules and what it knows about the workspace when it connects.
 */
function signInSteps(platform: AgentPlatform, agentId: string, agentName: string, agentUrl: string) {
  const claude = platform === "claude-ai";
  return [
    {
      title: `Add ${agentName} in ${claude ? "Claude" : "ChatGPT"}`,
      body: (
        <>
          <p>
            {claude ? (
              <>
                In Claude, open <span className="text-ink-2">Settings → Connectors</span> and choose{" "}
                <span className="text-ink-2">Add custom connector</span>. Name it{" "}
                <span className="text-ink-2">{agentName}</span> and paste this link.
              </>
            ) : (
              <>
                In ChatGPT, open <span className="text-ink-2">Settings → Apps &amp; Connectors</span>, turn on developer mode
                under Advanced if it asks, then choose <span className="text-ink-2">Create</span>. Name it{" "}
                <span className="text-ink-2">{agentName}</span> and paste this link.
              </>
            )}
          </p>
          <CodeBlock label="Link" code={agentUrl} />
          <p className="text-[12px] text-faint">
            This link is only for {agentName}. To have another agent in the same {claude ? "Claude" : "ChatGPT"} account, connect
            it here too and add its own link.
          </p>
        </>
      ),
    },
    {
      title: "Sign in and allow",
      body: (
        <p>
          Choose <span className="text-ink-2">Connect</span>. A Squircle page opens: check it says {agentName}, then choose{" "}
          <span className="text-ink-2">Allow</span>. There&apos;s nothing to paste. It learns its job, your instructions and your
          workspace when it connects.
        </p>
      ),
    },
    {
      title: "Say hello",
      body: (
        <>
          <p>
            In a new chat, turn on <span className="text-ink-2">{agentName}</span> in the tools menu and ask{" "}
            <span className="text-ink-2">“What are my Squircle tasks?”</span>. This turns green the moment it calls in.
          </p>
          <LiveCheck agentId={agentId} agentName={agentName} />
        </>
      ),
    },
  ];
}

/** Waits for the agent's first call, by watching when it was last seen. */
function LiveCheck({ agentId, agentName }: { agentId: string; agentName: string }) {
  // Counts only calls from now on, so an agent seen before still shows the moment it connects.
  const [since] = useState(() => Date.now() - 60_000);
  const { data } = useQuery({
    queryKey: ["agents", agentId, "connection", "live"],
    queryFn: () => agentService.connection(agentId),
    refetchInterval: (q) => (seenSince(q.state.data?.agent.lastSeenAt, since) ? false : 3000),
  });
  const seen = seenSince(data?.agent.lastSeenAt, since);
  return (
    <div className="flex h-10 items-center gap-2.5 rounded-[12px] bg-hover-soft px-3.5">
      <span className="relative flex size-2">
        {!seen && <span className="absolute inset-0 animate-ping rounded-full bg-faint/60" />}
        <span className={cn("relative size-2 rounded-full transition-colors", seen ? "bg-[#12B76A]" : "bg-faint")} />
      </span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={seen ? "on" : "wait"}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: easeOut } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          className={cn("text-[13px]", seen ? "font-medium text-ink" : "text-muted")}
        >
          {seen ? `${agentName} is connected` : `Waiting for ${agentName} to call in…`}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function seenSince(at: string | null | undefined, since: number) {
  return !!at && new Date(at).getTime() >= since;
}
