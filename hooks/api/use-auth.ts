"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authService } from "@/services/auth";

export function useSendCode() {
  return useMutation({ mutationFn: (email: string) => authService.sendCode(email) });
}

export function useVerifyCode() {
  return useMutation({ mutationFn: ({ email, code }: { email: string; code: string }) => authService.verify(email, code) });
}

/** Who's signed in, with their workspaces (works before a workspace exists). */
export function useAccount() {
  return useQuery({ queryKey: ["account"], queryFn: authService.me, staleTime: 60_000 });
}

export function useSetName() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: authService.setName, onSuccess: () => qc.invalidateQueries({ queryKey: ["account"] }) });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: authService.createWorkspace, onSuccess: () => qc.invalidateQueries() });
}

/** Sign out everywhere in this browser: end the session, forget cached data, go to sign-in. */
export function useSignOut() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: authService.signOut,
    onSettled: () => {
      qc.clear();
      router.replace("/sign-in");
      router.refresh();
    },
  });
}

export function useAcceptInvite() {
  return useMutation({ mutationFn: authService.acceptInvite });
}

/** Open another workspace: everything cached belongs to the old one, so start fresh. */
export function useSwitchWorkspace() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: authService.switchWorkspace,
    onSuccess: () => {
      qc.clear();
      router.replace("/home");
      router.refresh();
    },
  });
}

type Account = Awaited<ReturnType<typeof authService.me>>;

/** Change your profile. Shown at once; the server's answer replaces it. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.updateProfile,
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ["account"] });
      const before = qc.getQueryData<Account>(["account"]);
      qc.setQueryData<Account>(["account"], (old) =>
        old ? { ...old, user: { ...old.user, ...patch, prefs: patch.prefs ?? old.user.prefs } } : old,
      );
      return { before };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(["account"], ctx.before);
      toast.error(e.message);
    },
    onSuccess: (user) => {
      qc.setQueryData<Account>(["account"], (old) => (old ? { ...old, user } : old));
      // Names and photos show up in members, pickers and tasks.
      qc.invalidateQueries({ queryKey: ["members"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

/** Sign out on every device, this one included. */
export function useSignOutEverywhere() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.signOutEverywhere,
    onSuccess: () => {
      qc.clear();
      window.location.assign("/sign-in");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.deleteAccount,
    onSuccess: () => {
      qc.clear();
      window.location.assign("/");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRenameWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.renameWorkspace,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["account"] }),
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Delete the open workspace, then go to another one (or set up a new one). */
export function useDeleteWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authService.deleteWorkspace,
    onSuccess: () => {
      qc.clear();
      window.location.assign("/home");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
