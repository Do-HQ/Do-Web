"use client";

import { create } from "zustand";
import { toast } from "sonner";
import type { DecisionKind } from "@/lib/types";
import { getProjectStore } from "@/lib/project-store";

/* ---------- Decisions ("Needs you") ---------- */

/** A tool action an agent asked for: Squircle does it when it's approved. */
export type DecisionAction = { kind: string; args: Record<string, unknown>; done?: string; link?: string };

export type Decision = {
  id: string;
  kind: DecisionKind;
  from: { kind: "agent" | "person"; name: string };
  time: string;
  projectId: string;
  project: string;
  task: string;
  /** The task this decision is about, so it can be opened in its project. */
  taskId?: string;
  title: string;
  /** One line used on Home. */
  ask: string;
  why: string;
  rule: string;
  replyHint: string;
  preview?: { label: string; title: string; body: string };
  access?: { tool: string; scope: string; can: string[]; cannot: string[] };
  options?: { label: string; note: string; result: string }[];
  spend?: { what: string; terms: string };
  yes?: { label: string; result: string };
  no?: { label: string; result: string };
  action?: DecisionAction;
};

export const PROJECT_COLORS: Record<string, string> = {
  "website-relaunch": "#E8692A",
  "q1-hiring": "#2F6FD6",
  "mobile-app-v2": "#1F8A4C",
  "team-offsite": "#7A4FD0",
};

const DECISIONS: Decision[] = [
  {
    id: "copy", kind: "approval", from: { kind: "agent", name: "Writer agent" }, time: "10:05",
    projectId: "website-relaunch", project: "Website relaunch", task: "Write pricing page copy", taskId: "t21",
    title: "Approve the pricing page copy",
    ask: "Pricing page copy is ready. Approve it so Tunde can build the page?",
    why: "The draft follows your note to keep the headline under 12 words. Once approved, Tunde can start building the page.",
    preview: { label: "Draft · v2", title: "Simple pricing. No surprises.", body: "Pick a plan that fits your team today and change it whenever you want.\nEvery plan includes unlimited projects." },
    yes: { label: "Approve", result: "Approved. Tunde has been told the copy is ready." },
    no: { label: "Ask for changes", result: "Sent back. The Writer agent is revising it." },
    replyHint: "or say what to change…",
    rule: "You review copy on this project. Agents can't publish copy without a reviewer.",
  },
  {
    id: "ga", kind: "access", from: { kind: "agent", name: "Ops agent" }, time: "09:30",
    projectId: "website-relaunch", project: "Website relaunch", task: "Set up analytics", taskId: "t18",
    title: "Let the Ops agent use Google Analytics",
    ask: "Needs access to Google Analytics to finish setup, for this project only.",
    why: "It needs this to set up page tracking before launch. It will only touch this one property.",
    access: { tool: "Google Analytics", scope: "this project only", can: ["Read traffic reports", "Create goals and events"], cannot: ["Delete data or add users"] },
    yes: { label: "Allow", result: "Access granted. The Ops agent is back on analytics." },
    no: { label: "Not now", result: "Snoozed until tomorrow morning." },
    replyHint: "or say something like “read only for now”…",
    rule: "Connecting a new tool always needs a workspace admin. You are one.",
  },
  {
    id: "date", kind: "question", from: { kind: "agent", name: "Planner agent" }, time: "02:30",
    projectId: "team-offsite", project: "Team offsite", task: "Pick dates",
    title: "Which weekend should I book?",
    ask: "Two weekends work for everyone. Which one should I book?",
    why: "Both work for all 12 people. Hotel holds go out as soon as you pick.",
    options: [
      { label: "Jan 16–18", note: "Cheaper flights · one person arrives late Friday", result: "Booking Jan 16–18. Hotel holds go out today." },
      { label: "Jan 23–25", note: "Everyone arrives Friday afternoon", result: "Booking Jan 23–25. Hotel holds go out today." },
    ],
    replyHint: "or say “check February instead”…",
    rule: "You own Team offsite, so dates are your call.",
  },
  {
    id: "invites", kind: "approval", from: { kind: "agent", name: "Recruiter agent" }, time: "Yesterday",
    projectId: "q1-hiring", project: "Q1 hiring", task: "Interview designers",
    title: "Send interview invites to 4 candidates",
    ask: "Shortlisted 4 designers. Send them interview invites?",
    why: "I shortlisted 4 of 14 applicants using the scorecard you wrote. Invites offer slots next week.",
    preview: { label: "Email preview", title: "Interview for Product Designer at Squircle", body: "Hi {first name}, thanks for applying. We'd love to talk.\nPick a 45-minute slot that works for you next week." },
    yes: { label: "Send invites", result: "Invites sent to 4 candidates." },
    no: { label: "Show me the 4 first", result: "Shortlist opened." },
    replyHint: "or say “add the 5th candidate too”…",
    rule: "Agents ask before emailing anyone outside the team.",
  },
  {
    id: "push", kind: "question", from: { kind: "person", name: "Tunde K" }, time: "Yesterday",
    projectId: "website-relaunch", project: "Website relaunch", task: "Build pricing page", taskId: "t17",
    title: "Can the pricing page move to Dec 11?",
    ask: "Tunde asks to move the pricing page to Dec 11.",
    why: "The FAQ section needs one more component. Launch stays on Dec 18 either way.",
    options: [
      { label: "Yes, move to Dec 11", note: "An agent shifts the 1 task that depends on it", result: "Moved to Dec 11. Tunde has been told." },
      { label: "Keep Dec 9", note: "An agent helps Tunde with the FAQ", result: "Kept Dec 9. An agent is helping with the FAQ." },
    ],
    replyHint: "Reply to Tunde…",
    rule: "You lead this project, so date changes come to you.",
  },
  {
    id: "tool", kind: "spend", from: { kind: "agent", name: "QA agent" }, time: "Mon",
    projectId: "mobile-app-v2", project: "Mobile app v2", task: "Test on phones",
    title: "Pay for a device testing tool",
    ask: "Wants to pay for a device testing tool to catch phone layout bugs.",
    why: "Testing on real phones catches layout bugs the simulator misses. It already found 2.",
    spend: { what: "Device testing tool", terms: "per month · cancel anytime" },
    yes: { label: "Approve spend", result: "Approved. The QA agent signed up." },
    no: { label: "Decline", result: "Declined. The QA agent will stick to simulators." },
    replyHint: "or say “try the free trial first”…",
    rule: "Agents can never spend money without approval.",
  },
];

/* ---------- Agents ---------- */

export type AgentTool = { abbr: string; name: string; scope: string; on: boolean };
export type AgentWork = { state: "done" | "live" | "back"; what: string; project: string; when: string };
export type Agent = {
  id: string;
  name: string;
  job: string;
  now: string;
  working: boolean;
  paused: boolean;
  week: number;
  waiting: number;
  approval: string;
  tools: AgentTool[];
  asks: string[];
  recent: AgentWork[];
};

const AGENTS: Agent[] = [
  {
    id: "writer", name: "Writer", now: "Waiting for Ada to review pricing copy", working: true, paused: false, week: 9, waiting: 1, approval: "8 of 9",
    job: "Write pages, emails and posts in our brand voice: friendly, short, no jargon. Keep headlines under 12 words. Send drafts to the reviewer before anything is published.",
    tools: [
      { abbr: "DOC", name: "Docs and Files", scope: "Read and write on its projects", on: true },
      { abbr: "GM", name: "Gmail", scope: "Draft only, never send", on: true },
      { abbr: "WEB", name: "Website editor", scope: "Edit drafts, not live pages", on: false },
    ],
    asks: ["Publishing anything", "Emailing outside the team"],
    recent: [
      { state: "done", what: "Wrote pricing page copy", project: "Website relaunch", when: "10:05" },
      { state: "done", what: "Drafted launch email outline", project: "Website relaunch", when: "Tue" },
      { state: "back", what: "Revised homepage hero after feedback", project: "Website relaunch", when: "Mon" },
      { state: "done", what: "Wrote 3 job posts", project: "Q1 hiring", when: "Nov 4" },
    ],
  },
  {
    id: "research", name: "Research", now: "Reading 3 of 5 competitor sites", working: true, paused: false, week: 6, waiting: 0, approval: "6 of 6",
    job: "Find and summarize what matters: competitors, customers and market changes. Always link sources and keep summaries under a page.",
    tools: [
      { abbr: "WEB", name: "Web browsing", scope: "Public sites only", on: true },
      { abbr: "DOC", name: "Docs and Files", scope: "Read and write on its projects", on: true },
    ],
    asks: ["Paying for any report or data"],
    recent: [
      { state: "live", what: "Competitor scan", project: "Website relaunch", when: "now" },
      { state: "done", what: "Sitemap and page list", project: "Website relaunch", when: "Nov 8" },
      { state: "done", what: "Salary ranges for designers", project: "Q1 hiring", when: "Nov 2" },
    ],
  },
  {
    id: "ops", name: "Ops", now: "Waiting for analytics access", working: true, paused: false, week: 4, waiting: 1, approval: "4 of 4",
    job: "Set up and connect tools so the team doesn't have to. Explain every change in one sentence in the project chat.",
    tools: [
      { abbr: "GA", name: "Google Analytics", scope: "Website relaunch only", on: true },
      { abbr: "GH", name: "GitHub", scope: "Open pull requests, never merge", on: true },
      { abbr: "DNS", name: "Domain settings", scope: "Not allowed", on: false },
    ],
    asks: ["Connecting a new tool", "Changing anything live"],
    recent: [
      { state: "live", what: "Set up analytics", project: "Website relaunch", when: "now" },
      { state: "done", what: "Created staging site", project: "Website relaunch", when: "Nov 9" },
    ],
  },
  {
    id: "qa", name: "QA", now: "Idle · next run tonight", working: false, paused: false, week: 5, waiting: 1, approval: "5 of 5",
    job: "Test pages and apps on real devices. File one task per bug with a screenshot and steps to reproduce.",
    tools: [
      { abbr: "SIM", name: "Device simulator", scope: "Phones and tablets", on: true },
      { abbr: "DOC", name: "Docs and Files", scope: "Add screenshots", on: true },
    ],
    asks: ["Spending money"],
    recent: [
      { state: "done", what: "Found 2 layout bugs on small Android phones", project: "Mobile app v2", when: "06:15" },
      { state: "done", what: "Tested sign-up flow", project: "Mobile app v2", when: "Mon" },
    ],
  },
  {
    id: "planner", name: "Planner", now: "Waiting for you to pick dates", working: false, paused: false, week: 2, waiting: 1, approval: "2 of 2",
    job: "Plan events and schedules. Check everyone's calendar first and offer at most two options.",
    tools: [
      { abbr: "CAL", name: "Google Calendar", scope: "See free and busy only", on: true },
      { abbr: "GM", name: "Gmail", scope: "Draft only, never send", on: true },
    ],
    asks: ["Booking or paying for anything"],
    recent: [{ state: "done", what: "Found two weekends that work for 12 people", project: "Team offsite", when: "02:30" }],
  },
  {
    id: "recruiter", name: "Recruiter", now: "Waiting for you to send invites", working: false, paused: false, week: 3, waiting: 1, approval: "3 of 3",
    job: "Screen applicants against the scorecard, shortlist the best, and draft friendly interview invites.",
    tools: [
      { abbr: "ATS", name: "Hiring inbox", scope: "Read applications", on: true },
      { abbr: "GM", name: "Gmail", scope: "Draft only, never send", on: true },
    ],
    asks: ["Emailing candidates", "Rejecting anyone"],
    recent: [{ state: "done", what: "Screened 14 applicants, shortlisted 4", project: "Q1 hiring", when: "07:40" }],
  },
];

/* ---------- Store ---------- */

type WorkspaceState = {
  decisions: Decision[];
  /** decision id -> what happened */
  resolved: Record<string, string>;
  agents: Agent[];
  settingUp: string | null;
  resolve: (id: string, result: string, opts?: { silent?: boolean; fromProject?: boolean; approved?: boolean }) => void;
  unresolve: (id: string) => void;
  resetDecisions: () => void;
  togglePause: (agentId: string) => void;
  toggleTool: (agentId: string, toolName: string) => void;
  updateJob: (agentId: string, job: string) => void;
  addRule: (agentId: string, rule: string) => void;
  removeRule: (agentId: string, rule: string) => void;
  createAgent: (description: string) => string | null;
};

/** What a "yes" on a decision does to the project it belongs to. */
function applyToProject(d: Decision) {
  const store = getProjectStore(d.projectId).getState();
  if (d.id === "ga") store.grantAccess(true);
  if (d.id === "copy") store.approveTask("t21", true);
}

export const useWorkspace = create<WorkspaceState>()((set, get) => ({
  decisions: DECISIONS,
  resolved: {},
  agents: AGENTS,
  settingUp: null,

  resolve: (id, result, opts) => {
    if (get().resolved[id]) return;
    set((s) => ({ resolved: { ...s.resolved, [id]: result } }));
    if (!opts?.silent) toast.info(result);
    const d = get().decisions.find((x) => x.id === id);
    if (d && opts?.approved && !opts.fromProject) applyToProject(d);
  },
  unresolve: (id) => {
    set((s) => {
      const r = { ...s.resolved };
      delete r[id];
      return { resolved: r };
    });
    // Undoing an approval puts the task back where it was.
    if (id === "copy") getProjectStore("website-relaunch").getState().updateTask("t21", { status: "doing", live: "Waiting for your review" });
  },
  resetDecisions: () => set({ resolved: {} }),

  togglePause: (agentId) =>
    set((s) => ({ agents: s.agents.map((a) => (a.id === agentId ? { ...a, paused: !a.paused } : a)) })),
  toggleTool: (agentId, toolName) =>
    set((s) => ({
      agents: s.agents.map((a) =>
        a.id === agentId ? { ...a, tools: a.tools.map((t) => (t.name === toolName ? { ...t, on: !t.on } : t)) } : a,
      ),
    })),
  updateJob: (agentId, job) => set((s) => ({ agents: s.agents.map((a) => (a.id === agentId ? { ...a, job } : a)) })),
  addRule: (agentId, rule) => {
    const r = rule.trim();
    if (!r) return;
    set((s) => ({ agents: s.agents.map((a) => (a.id === agentId && !a.asks.includes(r) ? { ...a, asks: [...a.asks, r] } : a)) }));
  },
  removeRule: (agentId, rule) =>
    set((s) => ({ agents: s.agents.map((a) => (a.id === agentId ? { ...a, asks: a.asks.filter((x) => x !== rule) } : a)) })),

  createAgent: (description) => {
    const text = description.trim().replace(/[“”"]/g, "");
    if (!text) return null;
    const id = `agent-${Date.now()}`;
    // Name it after the first meaningful word: "posts our weekly update" -> "Weekly".
    const filler = new Set(["a", "an", "the", "our", "my", "that", "which", "who", "to", "and", "for", "posts", "post", "writes", "write", "makes", "make", "sends", "send", "checks", "check", "does", "do"]);
    const word = text.split(/\s+/).find((w) => !filler.has(w.toLowerCase())) ?? "New";
    const name = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    const agent: Agent = {
      id, name, now: "Ready · no tasks yet", working: false, paused: false, week: 0, waiting: 0, approval: "—",
      job: `${text.charAt(0).toUpperCase()}${text.slice(1)}. Ask a person before sharing anything outside the team.`,
      tools: [
        { abbr: "DOC", name: "Docs and Files", scope: "Read and write on its projects", on: true },
        { abbr: "CH", name: "Project chat", scope: "Post updates", on: true },
      ],
      asks: ["Sharing anything outside the team"],
      recent: [],
    };
    set((s) => ({ agents: [...s.agents, agent], settingUp: id }));
    setTimeout(() => {
      if (get().settingUp === id) set({ settingUp: null });
    }, 1600);
    return id;
  },
}));

/** Derived counts used by the sidebar and headers. */
export const selectOpenCount = (s: WorkspaceState) => s.decisions.filter((d) => !s.resolved[d.id]).length;
export const selectWorkingCount = (s: WorkspaceState) => s.agents.filter((a) => a.working && !a.paused).length;
