"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { chatService } from "@/services";
import { qk } from "@/lib/query-client";
import type { Comment } from "@/lib/project-store";

export function useChat(projectId: string) {
  return useQuery({ queryKey: qk.chat(projectId), queryFn: () => chatService.list(projectId) });
}

export function useSendMessage(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => chatService.send(projectId, body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: qk.chat(projectId) });
      const prev = qc.getQueryData<Comment[]>(qk.chat(projectId));
      qc.setQueryData<Comment[]>(qk.chat(projectId), (old = []) => [...old, { id: `temp-${Date.now()}`, who: "You", agent: false, time: "now", text: body }]);
      return { prev };
    },
    onError: (err, _b, ctx) => {
      qc.setQueryData(qk.chat(projectId), ctx?.prev);
      toast.error(err.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.chat(projectId) }),
  });
}
