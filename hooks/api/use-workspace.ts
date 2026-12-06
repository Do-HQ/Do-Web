"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "./use-auth";
import { projectGuestService, workspaceService } from "@/services";
import { qk } from "@/lib/query-client";

export function useMe() {
  return useQuery({ queryKey: qk.me, queryFn: workspaceService.me, staleTime: 5 * 60_000 });
}

export function useAgents() {
  return useQuery({ queryKey: qk.agents, queryFn: workspaceService.agents, staleTime: 5 * 60_000 });
}

export function useMembers() {
  // Live events refresh this when people join or leave; the short stale time covers missed ones.
  return useQuery({ queryKey: qk.members, queryFn: workspaceService.members, staleTime: 30_000 });
}

/** The open workspace's name ("" while loading). */
export function useWorkspaceName() {
  const workspaces = useAccount().data?.workspaces;
  const current = useMe().data?.workspaceId;
  return workspaces?.find((w) => w.id === current)?.name ?? workspaces?.[0]?.name ?? "";
}

/** Whether you're an admin of the open workspace. */
/** Your role in the open workspace ("" while loading). */
export function useRole() {
  const workspaces = useAccount().data?.workspaces;
  const current = useMe().data?.workspaceId;
  return workspaces?.find((w) => w.id === current)?.role ?? "";
}

/** Guests see only the projects shared with them, and no workspace-wide pages. */
export function useIsGuest() {
  return useRole() === "guest";
}

export function useIsAdmin() {
  const workspaces = useAccount().data?.workspaces;
  const current = useMe().data?.workspaceId;
  return workspaces?.find((w) => w.id === current)?.role === "admin";
}

/** Whether the current person's role is known yet (so "not an admin" isn't shown while loading). */
export function useRoleLoaded() {
  const account = useAccount().data;
  const me = useMe().data;
  return !!account && !!me;
}

/**
 * Who can open a project: the team (admins and members) plus the guests it's
 * shared with. Outside a project, everyone in the workspace. Guests can't list
 * other guests, so for them it's the team and themselves.
 */
export function useProjectPeople(projectId: string | null) {
  const members = useMembers().data;
  const guest = useIsGuest();
  const me = useMe().data?.user.id;
  const guests = useQuery({
    queryKey: qk.projectGuests(projectId ?? ""),
    queryFn: () => projectGuestService.list(projectId!),
    enabled: !!projectId && !guest,
    staleTime: 30_000,
  }).data;
  return useMemo(() => {
    if (!members) return undefined;
    if (!projectId) return members;
    const shared = new Set((guests ?? []).map((g) => g.id));
    return members.filter((m) => m.role !== "guest" || shared.has(m.id) || (guest && m.id === me));
  }, [members, projectId, guests, guest, me]);
}
