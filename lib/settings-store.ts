"use client";

import { create } from "zustand";
import { toast } from "sonner";
import { PEOPLE, type Person } from "@/lib/people";

export type Role = "Admin" | "Member" | "Guest";
export const ROLES: Role[] = ["Admin", "Member", "Guest"];
export type Member = Person & { role: Role; you?: boolean };
export type Invite = { id: string; email: string; role: Role; sent: string };
export type StartPage = "home" | "needs" | "last";
export type Digest = "instant" | "daily" | "weekly" | "off";

type Profile = {
  name: string;
  email: string;
  role: string;
  timezone: string;
  workStart: string;
  workEnd: string;
  workdays: string[];
  startPage: StartPage;
  reduceMotion: boolean;
};

type Notifications = {
  inApp: boolean;
  email: boolean;
  push: boolean;
  digest: Digest;
  dailyBrief: boolean;
  decisions: boolean;
  mentions: boolean;
  comments: boolean;
  dueSoon: boolean;
  agentFinished: boolean;
  quiet: boolean;
  quietStart: string;
  quietEnd: string;
  weekdaysOnly: boolean;
};

type WorkspaceSettings = {
  name: string;
  slug: string;
  visibility: "private" | "domain";
  domain: string;
};

type AgentDefaults = {
  autoAssign: boolean;
  pauseAll: boolean;
  askPublish: boolean;
  askEmail: boolean;
  askSpend: boolean;
  askDelete: boolean;
  monthlyBudget: string;
  logDays: "30" | "90" | "365";
};


export const YOU_ID = "ada";

/** Starting role for someone in the directory, before any change made here. */
const ADMINS = new Set(["ada", "tunde", "p5", "p42", "p118"]);
export function baseRole(p: Person): Role {
  if (ADMINS.has(p.id)) return "Admin";
  if (!p.email.endsWith("@squircle.app")) return "Guest";
  const n = Number(p.id.slice(1));
  return Number.isFinite(n) && n % 23 === 7 ? "Guest" : "Member";
}

type SettingsState = {
  profile: Profile;
  notifications: Notifications;
  workspace: WorkspaceSettings;
  /** Role changes keyed by person id. Anyone not listed keeps `baseRole`. */
  roles: Record<string, Role>;
  /** People removed from the workspace, keyed by person id. */
  removed: Record<string, true>;
  invites: Invite[];
  agents: AgentDefaults;
  setProfile: (p: Partial<Profile>) => void;
  setNotifications: (n: Partial<Notifications>) => void;
  setWorkspace: (w: Partial<WorkspaceSettings>) => void;
  setAgents: (a: Partial<AgentDefaults>) => void;
  invite: (email: string, role: Role) => boolean;
  inviteMany: (emails: string[], role: Role) => number;
  resendInvite: (id: string) => void;
  cancelInvite: (id: string) => void;
  setInviteRole: (id: string, role: Role) => void;
  setRole: (id: string, role: Role) => void;
  removeMember: (id: string) => void;
};

export const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const MEMBER_EMAILS = new Set(PEOPLE.map((p) => p.email));

export const useSettings = create<SettingsState>()((set, get) => ({
  profile: {
    name: "Ada Obi",
    email: "ada@squircle.app",
    role: "Head of Marketing",
    timezone: "Africa/Lagos",
    workStart: "09:00",
    workEnd: "17:30",
    workdays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    startPage: "home",
    reduceMotion: false,
  },
  notifications: {
    inApp: true,
    email: true,
    push: false,
    digest: "daily",
    dailyBrief: true,
    decisions: true,
    mentions: true,
    comments: true,
    dueSoon: true,
    agentFinished: false,
    quiet: true,
    quietStart: "19:00",
    quietEnd: "08:00",
    weekdaysOnly: true,
  },
  workspace: { name: "Squircle HQ", slug: "squircle-hq", visibility: "private", domain: "squircle.app" },
  roles: {},
  removed: {},
  invites: [
    { id: "inv-1", email: "jo@northwind.co", role: "Guest", sent: "2 days ago" },
    { id: "inv-2", email: "pat.lee@squircle.app", role: "Member", sent: "Nov 3" },
  ],
  agents: {
    autoAssign: true,
    pauseAll: false,
    askPublish: true,
    askEmail: true,
    askSpend: true,
    askDelete: true,
    monthlyBudget: "",
    logDays: "90",
  },


  setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
  setNotifications: (n) => set((s) => ({ notifications: { ...s.notifications, ...n } })),
  setWorkspace: (w) => set((s) => ({ workspace: { ...s.workspace, ...w } })),
  setAgents: (a) => set((s) => ({ agents: { ...s.agents, ...a } })),

  invite: (raw, role) => {
    const email = raw.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      toast.error("Enter a valid email address");
      return false;
    }
    return get().inviteMany([email], role) > 0;
  },
  inviteMany: (emails, role) => {
    const pending = new Set(get().invites.map((i) => i.email));
    const fresh = [...new Set(emails.map((e) => e.trim().toLowerCase()))].filter(
      (e) => EMAIL_RE.test(e) && !MEMBER_EMAILS.has(e) && !pending.has(e),
    );
    const skipped = emails.length - fresh.length;
    if (fresh.length) {
      const stamp = Date.now();
      set((s) => ({ invites: [...fresh.map((email, i) => ({ id: `inv-${stamp}-${i}`, email, role, sent: "Just now" })), ...s.invites] }));
      toast.success(fresh.length === 1 ? `Invite sent to ${fresh[0]}` : `${fresh.length} invites sent`, {
        description: skipped ? `${skipped} skipped: already in the workspace or invited` : undefined,
      });
    } else {
      toast.info("Everyone there is already in the workspace or invited");
    }
    return fresh.length;
  },
  resendInvite: (id) => {
    const inv = get().invites.find((i) => i.id === id);
    if (!inv) return;
    set((s) => ({ invites: s.invites.map((i) => (i.id === id ? { ...i, sent: "Just now" } : i)) }));
    toast.success(`Invite resent to ${inv.email}`);
  },
  cancelInvite: (id) => {
    const inv = get().invites.find((i) => i.id === id);
    set((s) => ({ invites: s.invites.filter((i) => i.id !== id) }));
    if (inv) toast.success(`Invite to ${inv.email} cancelled`);
  },
  setInviteRole: (id, role) => set((s) => ({ invites: s.invites.map((i) => (i.id === id ? { ...i, role } : i)) })),
  setRole: (id, role) => {
    const p = PEOPLE.find((x) => x.id === id);
    set((s) => ({ roles: { ...s.roles, [id]: role } }));
    if (p) toast.success(`${p.name} is now ${role === "Admin" ? "an" : "a"} ${role}`);
  },
  removeMember: (id) => {
    const p = PEOPLE.find((x) => x.id === id);
    set((s) => ({ removed: { ...s.removed, [id]: true } }));
    if (p) toast.success(`Removed ${p.name}`);
  },

}));
