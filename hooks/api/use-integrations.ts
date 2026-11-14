"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { integrationService, type ToolProvider } from "@/services";
import { qk } from "@/lib/query-client";

/** Which tools this workspace has connected, and which this server offers. */
export function useIntegrations() {
  return useQuery({ queryKey: qk.integrations, queryFn: integrationService.list, staleTime: 60_000 });
}

/** True once the tool is connected (for a personal tool like Gmail: by you). */
export function useConnected(p: ToolProvider) {
  const { data } = useIntegrations();
  return !!data?.integrations.some((i) => i.provider === p);
}

/**
 * Sends the browser to the tool to allow access. It comes back to Settings →
 * Connections, or to onboarding when started there (back: "/onboarding").
 */
export function useConnect(back?: "/onboarding") {
  return useMutation({
    mutationFn: (p: ToolProvider) => {
      document.cookie = `sq_connect_back=${back ?? "/settings/connections"}; path=/; max-age=900; samesite=lax`;
      return integrationService.start(p);
    },
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (err) => toast.error(err.message),
  });
}

export function useDisconnect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: ToolProvider) => integrationService.disconnect(p),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.integrations }),
    onError: (err) => toast.error(err.message),
  });
}

export function useSlackChannels(enabled: boolean) {
  return useQuery({ queryKey: qk.slackChannels, queryFn: integrationService.channels, enabled, staleTime: 5 * 60_000, retry: false });
}

export function useDriveFiles(q: string, enabled: boolean) {
  return useQuery({ queryKey: qk.driveFiles(q), queryFn: () => integrationService.driveFiles(q), enabled, staleTime: 60_000, retry: false, placeholderData: (prev) => prev });
}
