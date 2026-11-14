"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { blockRunService } from "@/services";
import { qk } from "@/lib/query-client";

/** An Agent block's latest runs and next scheduled run. Live updates keep it current. */
export function useBlockRuns(blockId: string) {
  return useQuery({ queryKey: qk.blockRuns(blockId), queryFn: () => blockRunService.runs(blockId), staleTime: 60_000 });
}

export function useRunBlock(blockId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => blockRunService.run(blockId),
    onSuccess: () => {
      toast.info("Started. The update will appear in chat.");
      qc.invalidateQueries({ queryKey: qk.blockRuns(blockId) });
    },
    onError: (err) => toast.error(err.message),
  });
}
