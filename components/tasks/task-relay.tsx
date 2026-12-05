"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import TextareaAutosize from "react-textarea-autosize";
import { toast } from "sonner";
import { useAgents } from "@/hooks/api/use-workspace";
import { taskService } from "@/services";
import { qk } from "@/lib/query-client";
import type { Task } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Play } from "@/components/ui/icons";

/** The relayed agent leading this task, if it's one (a tool someone runs by hand). */
export function useRelayedAgent(task: Task) {
  const agents = useAgents().data;
  if (task.owner.kind !== "agent") return null;
  const id = task.owner.id;
  return agents?.find((a) => a.id === id && a.platform === "relayed") ?? null;
}

/**
 * For a tool someone runs by hand: start the clock when you begin, add what
 * the tool made (text or a link), then mark it done. It's all saved as the
 * agent's work, with you as the person who ran it.
 */
export function TaskRelay({ task }: { task: Task }) {
  const agent = useRelayedAgent(task);
  const qc = useQueryClient();
  const [result, setResult] = useState("");
  const relay = useMutation({
    mutationFn: (body: Parameters<typeof taskService.relay>[1]) => taskService.relay(task.id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.task(task.id) }),
    onError: (e: Error) => toast.error(e.message),
  });
  if (!agent || task.status === "done") return null;
  const started = task.status === "doing";
  const add = () => {
    const text = result.trim();
    if (!text) return;
    const link = /^https?:\/\/\S+$/.test(text);
    relay.mutate(link ? { action: "output", url: text } : { action: "output", content: text }, { onSuccess: () => setResult("") });
  };

  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-hover-soft p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-[13px] font-semibold text-ink">Run it in {agent.name}</h3>
          <p className="text-[12px] leading-relaxed text-muted">
            {started
              ? "Paste what it made, or a link to it. Then mark it done."
              : `${agent.name} is a tool someone runs. Start when you begin, so its time is tracked.`}
          </p>
        </div>
        {!started && (
          <Button variant="accent" size="sm" className="shrink-0 gap-1.5" disabled={relay.isPending} onClick={() => relay.mutate({ action: "start" })}>
            <Play size={12} />
            Start
          </Button>
        )}
      </div>
      {started && (
        <>
          <label htmlFor={`relay-${task.id}`} className="sr-only">
            What it made
          </label>
          <TextareaAutosize
            id={`relay-${task.id}`}
            value={result}
            onChange={(e) => setResult(e.target.value)}
            minRows={3}
            maxRows={14}
            placeholder="Paste the result, or a link to it"
            className="resize-none rounded-[10px] bg-bg px-3 py-2.5 text-[16px] leading-relaxed text-ink outline-none placeholder:text-ghost sm:text-[13px]"
          />
          <div className="flex justify-end gap-1.5">
            <Button variant="ghost" size="sm" disabled={relay.isPending} onClick={() => relay.mutate({ action: "done" })}>
              Mark done
            </Button>
            <Button variant="accent" size="sm" disabled={!result.trim() || relay.isPending} onClick={add}>
              Add result
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
