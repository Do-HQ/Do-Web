"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { DownloadSimple, Lightning } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { useTestWebhook, useUpdateConnection } from "@/hooks/api/use-agents";
import type { AgentPlatform } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { C, CodeBlock, CopyField, CopyIcon, useCopy } from "./copy";
import { mcpSteps } from "./mcp-setup";
import { PlatformMark, isA2A, isMCP, isRelayed, platformOf } from "./platforms";
import { relayedSteps } from "./relayed-setup";

/* ---------- Webhook address, saved and tested in place ---------- */

export function WebhookField({
  agentId,
  initial,
  placeholder,
}: {
  agentId: string;
  initial: string;
  placeholder: string;
}) {
  const update = useUpdateConnection(agentId);
  const test = useTestWebhook(agentId);
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const dirty = value.trim() !== saved;

  const save = (then?: () => void) => {
    const v = value.trim();
    if (v === saved) return then?.();
    update.mutate(
      { webhookUrl: v },
      {
        onSuccess: () => {
          setSaved(v);
          if (then) then();
          else toast(v ? "Webhook address saved" : "Webhook address removed");
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-col gap-1.5 sm:flex-row">
        <label htmlFor={`hook-${agentId}`} className="sr-only">
          Webhook address
        </label>
        <input
          id={`hook-${agentId}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={() => dirty && save()}
          onKeyDown={(e) =>
            e.key === "Enter" && save(() => value.trim() && test.mutate())
          }
          inputMode="url"
          spellCheck={false}
          placeholder={placeholder}
          className="h-10 min-w-0 flex-1 rounded-[10px] bg-hover-soft px-3 text-[16px] font-medium text-ink outline-none placeholder:font-normal placeholder:text-ghost focus:bg-hover sm:text-[15px]"
        />
        <Button
          variant="soft"
          size="lg"
          className="h-10 shrink-0 gap-1.5"
          disabled={!value.trim() || update.isPending || test.isPending}
          onClick={() => save(() => test.mutate())}
        >
          {test.isPending ? "Sending…" : dirty ? "Save and test" : "Send test"}
        </Button>
      </div>
      {/* n8n's test address only answers while the editor is listening, so work sent later is lost. */}
      {/\/webhook-test\//.test(value) && (
        <span className="text-[12px] text-warn-ink">
          This is n8n&apos;s test URL, which only works while you&apos;re listening for a test event. Use the Production URL and activate the workflow.
        </span>
      )}
      <AnimatePresence initial={false}>
        {test.data && !dirty && (
          <motion.span
            initial={{ opacity: 0, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn(
              "flex items-center gap-1.5 text-[12px]",
              test.data.ok
                ? "text-success-ink"
                : "text-[#B42318] dark:text-[#F97066]",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                test.data.ok ? "bg-[#12B76A]" : "bg-[#F04438]",
              )}
            />
            {test.data.ok
              ? `It answered ${test.data.status} in ${test.data.ms} ms. You're connected.`
              : test.data.error}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Templates ---------- */

const KEY_PLACEHOLDER = "sqa_your_agent_key";

function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * An n8n workflow to paste straight onto the canvas: a Webhook trigger, a
 * check that lets test pings through without doing anything, a spot for the
 * agent's own steps, then two requests that report the result and finish.
 */
export function n8nWorkflow(name: string, key: string) {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "agent";
  const auth = {
    parameters: [{ name: "Authorization", value: `Bearer ${key}` }],
  };
  const report = (body: string) => ({
    method: "POST",
    url: "={{ $('Squircle').item.json.body.api.events }}",
    sendHeaders: true,
    headerParameters: auth,
    sendBody: true,
    specifyBody: "json",
    jsonBody: body,
    options: {},
  });
  return {
    name: `Squircle · ${name}`,
    nodes: [
      {
        parameters: {
          httpMethod: "POST",
          path: `squircle-${slug}-${uid().slice(0, 6)}`,
          options: {},
        },
        id: uid(),
        name: "Squircle",
        type: "n8n-nodes-base.webhook",
        typeVersion: 2,
        position: [0, 0],
        webhookId: uid(),
      },
      {
        parameters: {
          conditions: {
            options: {
              caseSensitive: true,
              leftValue: "",
              typeValidation: "strict",
            },
            conditions: [
              {
                id: uid(),
                leftValue: "={{ $json.body.event }}",
                rightValue: "ping",
                operator: { type: "string", operation: "notEquals" },
              },
            ],
            combinator: "and",
          },
          options: {},
        },
        id: uid(),
        name: "Is it work?",
        type: "n8n-nodes-base.if",
        typeVersion: 2,
        position: [220, 0],
      },
      {
        parameters: {
          assignments: {
            assignments: [
              {
                id: uid(),
                name: "title",
                value:
                  "={{ $json.body.task?.title ?? $json.body.request?.title ?? 'Work from Squircle' }}",
                type: "string",
              },
              {
                id: uid(),
                name: "result",
                value:
                  "=Replace this node with your steps. The brief is in body: task, steps, comments, knowledge and askFirst.",
                type: "string",
              },
            ],
          },
          options: {},
        },
        id: uid(),
        name: "Do the work",
        type: "n8n-nodes-base.set",
        typeVersion: 3.4,
        position: [440, -20],
      },
      {
        parameters: report(
          "={{ JSON.stringify({ type: 'output', title: $json.title, content: $json.result }) }}",
        ),
        id: uid(),
        name: "Send the result",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [660, -20],
      },
      {
        parameters: report(`={{ JSON.stringify({ type: 'done' }) }}`),
        id: uid(),
        name: "Mark it done",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [880, -20],
      },
    ],
    connections: {
      Squircle: { main: [[{ node: "Is it work?", type: "main", index: 0 }]] },
      "Is it work?": {
        main: [[{ node: "Do the work", type: "main", index: 0 }], []],
      },
      "Do the work": {
        main: [[{ node: "Send the result", type: "main", index: 0 }]],
      },
      "Send the result": {
        main: [[{ node: "Mark it done", type: "main", index: 0 }]],
      },
    },
    settings: { executionOrder: "v1" },
  };
}

const RUNNERS: Partial<Record<AgentPlatform, string>> = {
  claude:
    "# e.g. collect the text from claude_agent_sdk.query(prompt=brief(job))",
  openai: "# e.g. return Runner.run_sync(agent, brief(job)).final_output",
  langgraph:
    '# e.g. return graph.invoke({"messages": [("user", brief(job))]})["messages"][-1].content',
  crewai: '# e.g. return str(crew.kickoff(inputs={"brief": brief(job)}))',
};

function pythonReceiver(platform: AgentPlatform) {
  const runner =
    RUNNERS[platform] ?? "# Call your agent here and return what it made.";
  return `import hashlib, hmac, json, os, threading, time
import requests
from flask import Flask, abort, request

SECRET = os.environ["SQUIRCLE_WEBHOOK_SECRET"]   # whsec_…
KEY = os.environ["SQUIRCLE_AGENT_KEY"]           # sqa_…
app = Flask(__name__)


def verified(req):
    parts = dict(p.split("=", 1) for p in req.headers.get("Squircle-Signature", "").split(",") if "=" in p)
    t = parts.get("t", "0")
    if not t.isdigit() or abs(time.time() - int(t)) > 300:
        return False
    want = hmac.new(SECRET.encode(), t.encode() + b"." + req.get_data(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(want, parts.get("v1", ""))


@app.post("/squircle")
def squircle():
    if not verified(request):
        abort(401)
    job = request.get_json()
    if job["event"] != "ping":
        threading.Thread(target=work, args=(job,)).start()   # answer fast, work after
    return "", 202


def work(job):
    def report(event):
        requests.post(job["api"]["events"], json=event, headers={"Authorization": f"Bearer {KEY}"}, timeout=15)

    report({"type": "progress", "text": "Reading the brief"})
    result = run_agent(job)
    report({"type": "output", "title": (job.get("task") or {}).get("title", "Result"), "content": result})
    report({"type": "done"})


def brief(job):
    # The task, its plan, recent comments, workspace knowledge and the
    # things to ask about first (send {"type": "approval", …} and stop).
    return json.dumps(job, indent=2)


def run_agent(job):
    ${runner}
    return "…"
`;
}

/* ---------- Guide ---------- */

type Step = { title: React.ReactNode; body?: React.ReactNode };

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => (
        <li
          key={i}
          className="relative grid grid-cols-[24px_minmax(0,1fr)] gap-x-3.5 pb-7 last:pb-0 text-sm"
        >
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className="absolute bottom-1 left-[11.5px] top-8 w-px bg-rule"
            />
          )}
          <span className="flex size-6 items-center justify-center rounded-full bg-hover text-[12px] font-semibold tabular-nums text-ink-2">
            {i + 1}
          </span>
          <div className="flex min-w-0 flex-col gap-2.5 pt-[3px]">
            <h4 className="text-sm font-medium leading-[18px] text-ink">
              {s.title}
            </h4>
            {s.body && (
              <div className="flex min-w-0 flex-col gap-3 text-sm leading-relaxed text-muted">
                {s.body}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Field → value pairs to type into a no-code tool, each copyable. */
function Fields({ rows }: { rows: [string, string, boolean?][] }) {
  return (
    <div className="flex flex-col divide-y divide-rule overflow-hidden rounded-[12px] bg-hover-soft">
      {rows.map(([field, value, plain]) => (
        <FieldRow key={field} field={field} value={value} plain={plain} />
      ))}
    </div>
  );
}

function FieldRow({
  field,
  value,
  plain,
}: {
  field: string;
  value: string;
  plain?: boolean;
}) {
  const { copied, copy } = useCopy();
  return (
    <div className="grid min-h-[38px] grid-cols-[minmax(0,120px)_minmax(0,1fr)_28px] items-center gap-3 py-1 pl-3.5 pr-1.5 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)_28px]">
      <span className="truncate text-[12px] text-faint">{field}</span>
      <span
        className={cn(
          "truncate text-[12px]",
          plain ? "text-ink-2" : "font-mono text-ink-2",
        )}
      >
        {value}
      </span>
      {plain ? (
        <span />
      ) : (
        <Button
          variant="quiet"
          size="icon-sm"
          className="size-7"
          aria-label={`Copy ${field}`}
          onClick={() => copy(value)}
        >
          <CopyIcon copied={copied} />
        </Button>
      )}
    </div>
  );
}

export function SetupGuide({
  platform,
  agentId,
  agentName,
  apiBase,
  agentKey,
  webhookUrl,
  webhookAbove,
  inboxAddress,
}: {
  platform: AgentPlatform;
  agentId: string;
  agentName: string;
  apiBase: string;
  /** Only known right after connecting; otherwise a placeholder to replace. */
  agentKey?: string;
  webhookUrl: string;
  /** The page already shows the webhook field; point to it instead of repeating it. */
  webhookAbove?: boolean;
  /** The agent's email-in address, for tools a person runs. */
  inboxAddress?: string;
}) {
  const key = agentKey || KEY_PLACEHOLDER;
  const bearer = `Bearer ${key}`;
  const hook = (placeholder: string) =>
    webhookAbove ? (
      <p className="text-[12px] text-faint">
        Paste it into Webhook address above, then send a test.
      </p>
    ) : (
      <WebhookField
        agentId={agentId}
        initial={webhookUrl}
        placeholder={placeholder}
      />
    );
  const keyNote = agentKey ? null : (
    <p className="text-[12px] text-faint">
      Replace <C>{KEY_PLACEHOLDER}</C> with this agent&apos;s key. Lost it? Make
      a new one above.
    </p>
  );

  if (isRelayed(platform)) return <Steps steps={relayedSteps({ agentName, inboxAddress })} />;
  if (isA2A(platform)) {
    const origin = apiBase.replace(/\/api\/agent\/v1\/?$/, "");
    return (
      <Steps
        steps={[
          {
            title: "Point it at Squircle's Agent Card",
            body: (
              <>
                <p>A2A agents find Squircle here. It says how to send work and that your key goes in as a bearer token.</p>
                <CodeBlock code={`${origin}/.well-known/agent-card.json`} />
              </>
            ),
          },
          {
            title: "Send work with message/send",
            body: (
              <>
                <p>
                  The first line becomes the task, the rest its brief. <C>assignTo</C> and <C>project</C> are optional
                  names; without a project it goes to the newest one.
                </p>
                <CodeBlock
                  code={`curl -X POST ${origin}/api/a2a \\
  -H "Authorization: ${bearer}" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"kind":"message","role":"user","messageId":"1","parts":[{"kind":"text","text":"Write release notes for v2.3\\nShort, for customers."}],"metadata":{"assignTo":"Writer","project":"Launch"}}}}'`}
                />
                {keyNote}
              </>
            ),
          },
          {
            title: "Follow it with tasks/get",
            body: (
              <p>
                Status follows the task (submitted, working, completed). What the team hands in comes back as artifacts.
                Send a message with its <C>taskId</C> to add a note, or <C>tasks/cancel</C> if you don&apos;t need it.
              </p>
            ),
          },
        ]}
      />
    );
  }
  if (isMCP(platform)) {
    return <Steps steps={mcpSteps({ platform, agentId, agentName, apiBase, agentKey: key, keyNote })} />;
  }

  let steps: Step[];
  switch (platform) {
    case "n8n":
      steps = [
        {
          title: "Add the workflow to n8n",
          body: (
            <>
              <p>
                Copy it, open a new workflow in n8n and paste onto the canvas.
                It receives work, skips test pings, and reports the result back
                {agentKey ? " with this agent's key already filled in" : ""}.
              </p>
              <N8nCopy name={agentName} agentKey={key} />
              {keyNote}
            </>
          ),
        },
        {
          title: "Paste its webhook address here",
          body: (
            <>
              <p>
                Open the <C>Squircle</C> node, copy the{" "}
                <span className="text-ink-2">Production URL</span>, then
                activate the workflow.
              </p>
              {hook("https://your-n8n.app/webhook/squircle-…")}
            </>
          ),
        },
        {
          title: "Swap in your steps",
          body: (
            <p>
              Replace <C>Do the work</C> with your own nodes. Everything
              Squircle knows is under <C>body</C>: the task, its plan, recent
              comments, workspace knowledge and <C>askFirst</C>, the things to
              ask a person about before doing.
            </p>
          ),
        },
      ];
      break;
    case "zapier":
      steps = [
        {
          title: (
            <>
              Start a Zap with{" "}
              <span className="text-ink">Webhooks by Zapier → Catch Hook</span>
            </>
          ),
          body: (
            <>
              <p>
                Copy the webhook URL Zapier gives you, paste it here and send a
                test so Zapier has a sample to map from.
              </p>
              {hook("https://hooks.zapier.com/hooks/catch/…")}
            </>
          ),
        },
        {
          title: "Skip test pings",
          body: (
            <p>
              Add <span className="text-ink-2">Filter by Zapier</span>: only
              continue if <C>Event</C> does not exactly match <C>ping</C>.
            </p>
          ),
        },
        {
          title: "Add your steps",
          body: (
            <p>
              Use the fields from step 1, like <C>Task Title</C>, <C>Steps</C>{" "}
              and <C>Knowledge</C>. If something is in <C>Ask First</C>, send an
              approval instead and stop.
            </p>
          ),
        },
        {
          title: (
            <>
              Report back with{" "}
              <span className="text-ink">Webhooks by Zapier → POST</span>
            </>
          ),
          body: (
            <>
              <Fields
                rows={[
                  ["URL", "Api Events (from step 1)", true],
                  ["Payload Type", "json"],
                  ["Data · type", "output"],
                  ["Data · title", "Task Title (from step 1)", true],
                  ["Data · content", "Your step's result", true],
                  ["Headers · Authorization", bearer],
                ]}
              />
              <p>
                Then add one more POST with the same URL and header and{" "}
                <C>type</C> set to <C>done</C>.
              </p>
              {keyNote}
            </>
          ),
        },
      ];
      break;
    case "make":
      steps = [
        {
          title: (
            <>
              Start a scenario with{" "}
              <span className="text-ink">Webhooks → Custom webhook</span>
            </>
          ),
          body: (
            <>
              <p>
                Add a webhook, copy its address and paste it here. Sending a
                test lets Make learn the data structure.
              </p>
              {hook("https://hook.eu2.make.com/…")}
            </>
          ),
        },
        {
          title: "Skip test pings",
          body: (
            <p>
              On the route after the webhook, add a filter: <C>event</C>{" "}
              <span className="text-ink-2">Not equal to</span> <C>ping</C>.
            </p>
          ),
        },
        {
          title: "Add your modules",
          body: (
            <p>
              Map from the webhook bundle: <C>task.title</C>, <C>steps</C>,{" "}
              <C>comments</C> and <C>knowledge</C>. If something is in{" "}
              <C>askFirst</C>, send an approval instead and stop.
            </p>
          ),
        },
        {
          title: (
            <>
              Report back with{" "}
              <span className="text-ink">HTTP → Make a request</span>
            </>
          ),
          body: (
            <>
              <Fields
                rows={[
                  ["URL", "{{1.api.events}}"],
                  ["Method", "POST", true],
                  ["Header", bearer],
                  ["Body type", "Raw · JSON (application/json)", true],
                  [
                    "Request content",
                    '{"type":"output","title":"{{1.task.title}}","content":"…"}',
                  ],
                ]}
              />
              <p>
                Finish with one more request whose content is{" "}
                <C>{'{"type":"done"}'}</C>.
              </p>
              {keyNote}
            </>
          ),
        },
      ];
      break;
    default:
      steps = [
        {
          title: "Receive work",
          body: (
            <>
              <p>
                Squircle POSTs each job as JSON, signed with your signing secret
                in <C>Squircle-Signature</C>. Answer within 15 seconds and do
                the work after.
              </p>
              <CodeBlock
                label="server.py"
                code={pythonReceiver(platform)}
                maxHeight={340}
              />
            </>
          ),
        },
        {
          title: "Paste your endpoint here",
          body: hook("https://agents.yourcompany.com/squircle"),
        },
        {
          title: "Report what it does",
          body: (
            <>
              <p>
                Post events to <C>api.events</C> from the job: <C>progress</C>,{" "}
                <C>step</C>, <C>output</C>, <C>approval</C>, <C>done</C> or{" "}
                <C>failed</C>. Work it does on its own goes to <C>/reports</C>.
              </p>
              <CodeBlock
                code={`curl -X POST ${apiBase}/reports \\
  -H "Authorization: ${bearer}" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Posted the weekly update","url":"https://…"}'`}
              />
              {keyNote}
            </>
          ),
        },
      ];
  }

  return <Steps steps={steps} />;
}

function N8nCopy({ name, agentKey }: { name: string; agentKey: string }) {
  const json = useMemo(
    () => JSON.stringify(n8nWorkflow(name, agentKey), null, 2),
    [name, agentKey],
  );
  const { copied, copy } = useCopy();
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `squircle-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`,
    });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="flex items-center gap-3 rounded-[12px] bg-hover-soft p-2 pl-3">
      <PlatformMark platform="n8n" size={22} />
      <span className="min-w-0 flex-1 truncate text-[12px] text-faint">
        <span className="text-ink-2">Webhook</span> → Skip pings →{" "}
        <span className="text-ink-2">Your steps</span> → Report → Done
      </span>
      <Button
        variant="quiet"
        size="icon-sm"
        className="size-8"
        aria-label="Download workflow"
        onClick={download}
      >
        <DownloadSimple size={15} />
      </Button>
      <Button variant="accent" className="gap-1.5" onClick={() => copy(json)}>
        <CopyIcon copied={copied} />
        {copied ? "Copied" : "Copy workflow"}
      </Button>
    </div>
  );
}

/** Platform name, for headings. */
export function platformName(p?: string | null) {
  return platformOf(p).name;
}

export { CopyField };
