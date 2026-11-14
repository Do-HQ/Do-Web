"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { agentService } from "@/services";
import { qk } from "@/lib/query-client";
import { useIsGuest } from "@/hooks/api/use-workspace";
import type { AgentPatch, ApiAgent, ApiAgentActivity } from "@/lib/api/types";

type Activity = { agents: ApiAgentActivity[]; rules: string[] };

/** Agents with what they're doing now. The worker announces every change, so it refetches only then. */
export function useAgentActivity() {
  const guest = useIsGuest();
  return useQuery({
    enabled: !guest, queryKey: qk.agentActivity, queryFn: agentService.activity, staleTime: 5 * 60_000 });
}

/** How many agents are working right now (the sidebar's count). */
export function useWorkingCount() {
  return useAgentActivity().data?.agents.filter((a) => a.working && !a.paused).length ?? 0;
}

/** Plain words for the workspace rule codes; anything else is already plain words. */
export const RULE_TEXT: Record<string, string> = {
  publish: "Publishes anything",
  email_outside: "Emails someone outside the workspace",
  spend: "Spends money or buys a tool",
  delete: "Deletes files or data",
};
export const ruleText = (r: string) => RULE_TEXT[r] ?? r;

function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: qk.agentActivity }), qc.invalidateQueries({ queryKey: qk.agents })]);
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...patch }: AgentPatch & { id: string }) => agentService.update(id, patch),
    // Show the change at once; the server's answer replaces it.
    onMutate: async ({ id, ...patch }) => {
      await Promise.all([qc.cancelQueries({ queryKey: qk.agentActivity }), qc.cancelQueries({ queryKey: qk.agents })]);
      const before = qc.getQueryData<Activity>(qk.agentActivity);
      const beforeList = qc.getQueryData<ApiAgent[]>(qk.agents);
      qc.setQueryData<Activity>(qk.agentActivity, (old) =>
        old ? { ...old, agents: old.agents.map((a) => (a.id === id ? { ...a, ...patch, now: patch.paused ? "Paused" : a.now } : a)) } : old,
      );
      // Its name and look show everywhere it appears, so update the plain list too.
      qc.setQueryData<ApiAgent[]>(qk.agents, (old) => old?.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      return { before, beforeList };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(qk.agentActivity, ctx.before);
      if (ctx?.beforeList) qc.setQueryData(qk.agents, ctx.beforeList);
      toast.error(e.message);
    },
    onSettled: refresh,
  });
}

export function useCreateAgent() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: agentService.create,
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePauseAll() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: agentService.pauseAll,
    onSuccess: (_d, paused) => {
      toast.success(paused ? "All agents paused" : "Agents resumed");
      return refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useSetAgentRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: agentService.setRules,
    onMutate: async (rules) => {
      await qc.cancelQueries({ queryKey: qk.agentActivity });
      const before = qc.getQueryData<Activity>(qk.agentActivity);
      qc.setQueryData<Activity>(qk.agentActivity, (old) => (old ? { ...old, rules } : old));
      return { before };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(qk.agentActivity, ctx.before);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.agentActivity }),
  });
}
