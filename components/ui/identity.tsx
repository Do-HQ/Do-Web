"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn, initials } from "@/lib/utils";
import { qk } from "@/lib/query-client";
import { workspaceService } from "@/services";
import { AgentIcon, agentColor, agentColorVars, agentInk, agentTint } from "@/lib/agent-look";

/**
 * Agent glyph: an outlined squircle (the Squircle shape) with a small dot,
 * drawn in currentColor. Rounded, quiet, and clearly different from a
 * person's initials circle.
 */
export function AgentGlyph({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className={cn("shrink-0", className)}>
      <path d="M12 3.5c5.9 0 8.5 2.6 8.5 8.5s-2.6 8.5-8.5 8.5-8.5-2.6-8.5-8.5 2.6-8.5 8.5-8.5z" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

/** Who an agent mark is for: its id, or its name ("Writer" or "Writer agent"). */
export type AgentRef = { id?: string | null; name?: string | null };

/** Finds a workspace agent's look from the cached agents list. */
function useAgentLook(agent?: AgentRef | null) {
  const { data } = useQuery({ queryKey: qk.agents, queryFn: workspaceService.agents, staleTime: 5 * 60_000, enabled: !!agent });
  if (!agent) return null;
  // By id, else by name: exactly, or as older text wrote it ("Writer agent").
  const name = agent.name?.toLowerCase();
  const short = name?.replace(/ agent$/, "");
  const a = data?.find((x) => agent.id && x.id === agent.id) ?? data?.find((x) => name && (x.name.toLowerCase() === name || x.name.toLowerCase() === short));
  if (!a && !agent.id && !name) return null;
  return { color: a?.color ?? "", icon: a?.icon ?? "", seed: a?.id ?? agent.id ?? name ?? "" };
}

/**
 * The agent mark. Pass `agent` to draw that agent in its own color and icon
 * (a soft tile from 16px up, the icon alone below that); without it, the
 * Squircle glyph in accent orange. `look` overrides it, for previews.
 */
export function AgentMark({
  size = 16,
  muted = false,
  className,
  agent,
  look,
}: {
  size?: number;
  muted?: boolean;
  className?: string;
  agent?: AgentRef | null;
  look?: { color: string; icon: string; seed: string };
}) {
  const found = useAgentLook(look ? null : agent);
  const l = look ?? found;
  if (!l) {
    return <AgentGlyph size={size} className={cn("transition-colors duration-300", muted ? "text-disabled" : "text-accent", className)} />;
  }
  const color = agentColor(l.color, l.seed);
  if (size < 16) {
    return (
      <span aria-hidden style={agentColorVars(color)} className={cn("inline-flex shrink-0 transition-colors duration-300", muted ? "text-disabled" : agentInk, className)}>
        <AgentIcon icon={l.icon} size={size} still />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...agentColorVars(color), width: size, height: size, borderRadius: Math.round(size * 0.34) }}
      className={cn("inline-flex shrink-0 items-center justify-center transition-colors duration-300", muted ? "bg-hover text-disabled" : cn(agentTint, agentInk), className)}
    >
      {/* Animated icons move only where the mark is big (headers, pickers); small marks in lists stay calm. */}
      <AgentIcon icon={l.icon} size={Math.round(size * 0.68)} still={size < 30} />
    </span>
  );
}

/**
 * Anyone the UI shows as a person. Pass whatever is known: an account from
 * the API (id, name, email, photo version), or just a name or an email for
 * people who aren't users (calendar guests, typed invite addresses).
 */
export type AvatarUser = {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  /** A photo URL or data: URL, when one is already at hand (e.g. your own profile while editing). */
  avatar?: string | null;
  /** From the API: set when they have a photo; part of its cacheable URL. */
  avatarVersion?: string | null;
};

const ID = /^[0-9a-fA-F-]{36}$/;

/** The photo URL for a user, or null when they don't have one. */
export function avatarUrl(u: AvatarUser | null | undefined): string | null {
  if (!u) return null;
  if (u.avatar) return u.avatar;
  if (u.id && u.avatarVersion && ID.test(u.id)) return `/api/avatars/${u.id}?v=${encodeURIComponent(u.avatarVersion)}`;
  return null;
}

/** Initials from the name, else from the email's first part ("ada.obi@…" -> "AO"). */
export function avatarInitials(u: AvatarUser | null | undefined): string {
  const name = u?.name?.trim();
  if (name && name !== "Unassigned") return initials(name) || "?";
  const local = u?.email?.split("@")[0];
  if (local) return initials(local.replace(/[._-]+/g, " ")) || local[0]!.toUpperCase();
  return name === "Unassigned" ? "–" : "?";
}

const NO_MEMBERS: { id: string; avatarVersion?: string }[] = [];

/**
 * A person: their photo when they have one, otherwise initials in a soft
 * circle. Given only an id, it looks the photo up among workspace members
 * already loaded on the page (it never fetches on its own).
 */
export function PersonAvatar({ user, size = 20, className }: { user: AvatarUser | null | undefined; size?: number; className?: string }) {
  const members = useQuery({ queryKey: qk.members, queryFn: workspaceService.members, enabled: false }).data ?? NO_MEMBERS;
  const known = !user?.avatar && !user?.avatarVersion && user?.id ? members.find((m) => m.id === user.id) : undefined;
  const src = avatarUrl(known ? { ...user, avatarVersion: known.avatarVersion } : user);
  const [failed, setFailed] = useState<string | null>(null);

  if (src && failed !== src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(src)}
        className={cn("shrink-0 rounded-full bg-person object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full bg-person font-semibold text-person-ink",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.4)) }}
    >
      {avatarInitials(user)}
    </span>
  );
}

export type Owner =
  | { kind: "agent"; name: string; id?: string }
  | { kind: "person"; name: string; fullName?: string; id?: string; avatarVersion?: string }
  | { kind: "pending" };

export function OwnerChip({ owner, className }: { owner: Owner; className?: string }) {
  if (owner.kind === "pending") {
    return (
      <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[12px] text-faint", className)}>
        <AgentMark size={15} muted className="animate-pulse-dot" />
        <span className="truncate">Assigning…</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[12px] text-ink-2", className)}>
      {owner.kind === "agent" ? <AgentMark size={15} agent={owner} /> : <PersonAvatar user={{ ...owner, name: owner.fullName ?? owner.name }} size={18} />}
      <span className="truncate">{owner.name}</span>
    </span>
  );
}

/** Pulsing dot for "an agent is doing this right now". */
export function LiveDot({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-[5px] shrink-0 rounded-full bg-accent animate-pulse-dot", className)} />;
}
