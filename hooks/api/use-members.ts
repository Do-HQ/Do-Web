"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { memberService } from "@/services";
import { qk } from "@/lib/query-client";
import type { ApiRole } from "@/lib/api/types";

export function useInvites(enabled = true) {
  return useQuery({ queryKey: qk.invites, queryFn: memberService.invites, staleTime: 30_000, enabled });
}

function useRefresh() {
  const qc = useQueryClient();
  // Projects too: a removed person's tasks become unassigned.
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.members }),
      qc.invalidateQueries({ queryKey: qk.invites }),
      qc.invalidateQueries({ queryKey: qk.projects }),
      qc.invalidateQueries({ queryKey: ["project"] }),
    ]);
}

const onError = (e: Error) => toast.error(e.message);

export function useSendInvites() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ emails, role, projectId }: { emails: string[]; role: ApiRole; projectId?: string }) => memberService.invite(emails, role, projectId),
    onSuccess: (r) => {
      const n = r.invites.length;
      const failed = r.invites.filter((i) => !i.emailed).length;
      if (n) toast.success(n === 1 ? `Invite sent to ${r.invites[0]!.email}` : `${n} invites sent`);
      if (failed) toast.error(`${failed} ${failed === 1 ? "email" : "emails"} couldn't be sent. Try Resend in a minute.`);
      if (r.alreadyMembers.length) toast.info(`Already in the workspace: ${r.alreadyMembers.join(", ")}`);
      // Development only: the API hands back the link because emails are only logged.
      const dev = r.invites.find((i) => i.devLink);
      if (dev?.devLink) console.info("[dev] invite link:", dev.devLink);
      return refresh();
    },
    onError,
  });
}

export function useResendInvite() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: memberService.resend,
    onSuccess: (i) => {
      if (i.emailed) toast.success(`Invite sent again to ${i.email}`);
      else toast.error(`Couldn't email ${i.email}. Try again in a minute.`);
      if (i.devLink) console.info("[dev] invite link:", i.devLink);
      return refresh();
    },
    onError,
  });
}

export function useCancelInvite() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: memberService.cancel, onSuccess: refresh, onError });
}

export function useSetInviteRole() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, role }: { id: string; role: ApiRole }) => memberService.setInviteRole(id, role), onSuccess: refresh, onError });
}

export function useSetMemberRole() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, role }: { id: string; role: ApiRole }) => memberService.setRole(id, role), onSuccess: refresh, onError });
}

export function useRemoveMember() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: memberService.remove, onSuccess: refresh, onError });
}
