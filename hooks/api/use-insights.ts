"use client";

import { useQuery } from "@tanstack/react-query";
import { insightService } from "@/services/insights";
import { useIsGuest } from "@/hooks/api/use-workspace";

export const focusKey = ["focus"] as const;
export const impactKey = (taskId: string) => ["impact", taskId] as const;

/** Your open tasks, most pressing first, each with what a slip would cost. Refreshed when tasks change (see use-live). */
export function useFocus() {
  const guest = useIsGuest();
  return useQuery({ enabled: !guest, queryKey: focusKey, queryFn: insightService.focus, staleTime: 60_000 });
}

/** What one task's timing means for its project. */
export function useTaskImpact(taskId: string | null | undefined) {
  return useQuery({ enabled: !!taskId, queryKey: impactKey(taskId ?? ""), queryFn: () => insightService.impact(taskId!), staleTime: 30_000 });
}
