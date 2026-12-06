"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { codeService, type TaskCode } from "@/services";
import { qk } from "@/lib/query-client";

/**
 * A task's branch, changes and pull request. GitHub's webhooks refresh it the
 * moment something happens (code.updated); while the sheet is open it also
 * checks every 15 seconds, for servers GitHub's webhooks can't reach.
 */
export function useTaskCode(taskId: string, enabled = true) {
  return useQuery({
    queryKey: qk.taskCode(taskId),
    queryFn: () => codeService.task(taskId),
    enabled: enabled && !taskId.startsWith("temp-"),
    refetchInterval: (q) => (q.state.data?.code && q.state.data.code.prState !== "merged" ? 15_000 : false),
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
}

export function useProjectRepo(projectId: string) {
  return useQuery({ queryKey: qk.projectRepo(projectId), queryFn: () => codeService.repoState(projectId), enabled: !!projectId, staleTime: 60_000 });
}

export function useGitHubRepos(enabled: boolean) {
  return useQuery({ queryKey: qk.githubRepos, queryFn: codeService.repos, enabled, staleTime: 60_000, retry: false });
}

export function useLinkRepo(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { repo: string; actionsRunner: boolean; workflowFile?: string }) => codeService.link(projectId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.projectRepo(projectId) }),
    onError: (err) => toast.error(err.message),
  });
}

export function useUnlinkRepo(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => codeService.unlink(projectId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.projectRepo(projectId) }),
    onError: (err) => toast.error(err.message),
  });
}

export function useDispatch(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => codeService.dispatch(taskId),
    onSuccess: () => {
      toast.success("Sent to GitHub Actions");
      qc.invalidateQueries({ queryKey: qk.taskCode(taskId) });
    },
    onError: (err) => toast.error(err.message),
  });
}

export function useSendFeedback(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => codeService.feedback(taskId, ids),
    onSuccess: ({ sent }) => {
      toast.success(sent === 1 ? "Sent to the agent" : `Sent ${sent} comments to the agent`);
      qc.invalidateQueries({ queryKey: qk.task(taskId) });
    },
    onError: (err) => toast.error(err.message),
  });
}

/** Say whether the task changes code; null lets its agent decide. Shows the choice at once. */
export function useSetChangesCode(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: boolean | null) => codeService.setChangesCode(taskId, v),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: qk.taskCode(taskId) });
      const prev = qc.getQueryData<TaskCode>(qk.taskCode(taskId));
      if (prev) qc.setQueryData<TaskCode>(qk.taskCode(taskId), { ...prev, changesCode: v });
      return { prev };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.taskCode(taskId), ctx.prev);
      toast.error(err.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.taskCode(taskId) }),
  });
}
