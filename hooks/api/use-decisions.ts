"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { decisionService } from "@/services";
import { qk } from "@/lib/query-client";
import { useIsGuest } from "@/hooks/api/use-workspace";
import type { Decision } from "@/lib/workspace-store";

type Feed = Awaited<ReturnType<typeof decisionService.list>>;

/** "Needs you": open decisions, plus recently answered ones with what happened. */
export function useDecisions() {
  // Decisions are the team's; guests don't get them.
  const guest = useIsGuest();
  return useQuery({ queryKey: qk.decisions, queryFn: decisionService.list, enabled: !guest });
}

export function useOpenDecisionCount(): number {
  return useDecisions().data?.openCount ?? 0;
}

/**
 * Answer a decision. The list marks it answered at once; if saving fails it
 * goes back to open with a message.
 */
export function useResolveDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, answer, note, args }: { decision: Decision; answer: "approved" | "changes" | "declined"; note?: string; label: string; args?: Record<string, unknown> }) =>
      decisionService.resolve(decision.id, answer, note, answer === "approved" ? args : undefined),
    onMutate: async ({ decision, label }) => {
      await qc.cancelQueries({ queryKey: qk.decisions });
      const prev = qc.getQueryData<Feed>(qk.decisions);
      qc.setQueryData<Feed>(qk.decisions, (old) =>
        old && { ...old, resolved: { ...old.resolved, [decision.id]: label }, openCount: Math.max(0, old.openCount - 1) },
      );
      return { prev };
    },
    onError: (err, _v, ctx) => {
      qc.setQueryData(qk.decisions, ctx?.prev);
      toast.error(err.message);
    },
    onSettled: (_d, _e, { decision }) => {
      qc.invalidateQueries({ queryKey: qk.decisions });
      if (decision.projectId) qc.invalidateQueries({ queryKey: qk.project(decision.projectId) });
      if (decision.taskId) qc.invalidateQueries({ queryKey: qk.task(decision.taskId) });
    },
  });
}
