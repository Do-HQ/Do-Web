"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { useAgents, useMe, useProjectPeople } from "@/hooks/api/use-workspace";
import { useOptionalProjectId } from "@/lib/project-store";
import { useAccount } from "@/hooks/api/use-auth";
import type { Person } from "@/lib/people";

/**
 * Everyone you can pick or @mention: the open workspace's real members and
 * agents. Pickers read it through the hook; code outside React (drawing
 * mentions in text) reads the names from the small store below, which
 * <DirectorySync> keeps current.
 */

export type DirectoryAgent = { id: string; name: string; job: string; paused: boolean };

const displayName = (name: string, email: string) => name || email.split("@")[0] || email;

export function useDirectory() {
  // In a project, only people who can open it: the team and the guests it's shared with.
  const members = useProjectPeople(useOptionalProjectId());
  const agents = useAgents().data;
  const me = useMe().data?.user;
  return useMemo(() => {
    const people: Person[] = (members ?? []).map((m) => ({ id: m.id, name: displayName(m.name, m.email), email: m.email, title: m.role === "admin" ? "Admin" : m.role === "guest" ? "Guest" : "", team: "", avatarVersion: m.avatarVersion }));
    const list: DirectoryAgent[] = (agents ?? []).map((a) => ({ id: a.id, name: a.name, job: a.job, paused: a.paused }));
    return { people, agents: list, meId: me?.id ?? null, ready: !!members && !!agents };
  }, [members, agents, me]);
}

/** People whose name or email matches, names that start with the query first. */
export function searchDirectory(people: Person[], q: string, limit = 40): Person[] {
  const query = q.trim().toLowerCase();
  if (!query) return people.slice(0, limit);
  const starts: Person[] = [];
  const rest: Person[] = [];
  for (const p of people) {
    const name = p.name.toLowerCase();
    if (name.startsWith(query) || name.split(" ").some((w) => w.startsWith(query))) starts.push(p);
    else if (p.email.toLowerCase().includes(query)) rest.push(p);
  }
  return [...starts, ...rest].slice(0, limit);
}

type Names = { agents: string[]; people: string[] };
export const useDirectoryNames = create<Names>()(() => ({ agents: [], people: [] }));

/**
 * Keeps the mention names in step with the workspace, and applies your saved
 * "Reduce motion" (it follows you across devices). Mounted once in the app shell.
 */
export function DirectorySync() {
  const reduceMotion = useAccount().data?.user?.prefs?.reduceMotion;
  useEffect(() => {
    if (reduceMotion !== undefined) document.documentElement.classList.toggle("reduce-motion", reduceMotion);
  }, [reduceMotion]);
  const { people, agents } = useDirectory();
  const key = `${agents.map((a) => a.name).join("|")}#${people.map((p) => p.name).join("|")}`;
  useEffect(() => {
    useDirectoryNames.setState({ agents: agents.map((a) => `${a.name} agent`), people: people.map((p) => p.name) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
