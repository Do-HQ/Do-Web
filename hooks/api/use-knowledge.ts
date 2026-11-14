"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { knowledgeService } from "@/services";
import { qk } from "@/lib/query-client";

/** The workspace's knowledge. Checks back every few seconds while a link is being read. */
export function useKnowledge() {
  return useQuery({
    queryKey: qk.knowledge,
    queryFn: knowledgeService.get,
    refetchInterval: (q) => (q.state.data?.items.some((i) => i.status === "reading") ? 2500 : false),
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: qk.knowledge });
}
const onError = (e: Error) => toast.error(e.message);

export function useSetKnowledgeProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: knowledgeService.setProfile,
    onSuccess: (k) => qc.setQueryData(qk.knowledge, k),
    onError,
  });
}

export function useAddLink() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ url, title }: { url: string; title?: string }) => knowledgeService.addLink(url, title), onSuccess: refresh, onError });
}

export function useAddDoc() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ title, body }: { title: string; body: string }) => knowledgeService.addDoc(title, body), onSuccess: refresh, onError });
}

export function useRefreshSource() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: knowledgeService.refresh, onSuccess: refresh, onError });
}

export function useRemoveSource() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: knowledgeService.remove, onSuccess: refresh, onError });
}
