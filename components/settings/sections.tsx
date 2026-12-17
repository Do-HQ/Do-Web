"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { PencilSimple } from "@/components/ui/icons";
import { ruleText, useAgentActivity, usePauseAll, useSetAgentRules, useUpdateAgent } from "@/hooks/api/use-agents";
import { useIsAdmin, useMembers, useWorkspaceName } from "@/hooks/api/use-workspace";
import { useAccount, useDeleteAccount, useDeleteWorkspace, useRenameWorkspace, useSignOutEverywhere, useUpdateProfile } from "@/hooks/api/use-auth";
import { Button } from "@/components/ui/button";
import { PersonAvatar, AgentGlyph, AgentMark } from "@/components/ui/identity";
import { Switch } from "@/components/ui/switch";
import { springSoft } from "@/lib/motion";
import { Confirm, CONTROL_W, DANGER_TEXT, Row, Section, SegmentedControl, SelectMenu, SettingsPage, TextField, ToggleRow } from "./settings-ui";
import { cn } from "@/lib/utils";
import type { ApiEmailPrefs } from "@/lib/api/types";
import { Skeleton, SkeletonFields, SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

export { MembersSettings } from "./members";
export { IntegrationSettings } from "./integrations";
export { PlanSettings } from "./plan";

const TIMEZONES = [
  { value: "Africa/Lagos", label: "Lagos (WAT)" },
  { value: "Europe/London", label: "London (GMT)" },
  { value: "Europe/Berlin", label: "Berlin (CET)" },
  { value: "America/New_York", label: "New York (ET)" },
  { value: "America/Los_Angeles", label: "Los Angeles (PT)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
];
const HOURS = Array.from({ length: 24 * 2 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 ? "30" : "00";
  return { value: `${h}:${m}`, label: `${h}:${m}` };
});
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const saved = (what: string) => toast.success(`${what} saved`);

const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: springSoft,
  className: "overflow-hidden",
} as const;

/* ---------------- Profile ---------------- */

const DEFAULT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/** Shrinks a photo in the browser to a small square JPEG (it's stored with your profile). */
async function photoToDataURL(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  // Center crop to a square.
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  for (const q of [0.85, 0.7, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length < 190_000) return url;
  }
  throw new Error("That photo is too detailed to use. Try another one.");
}

export function ProfileSettings() {
  const account = useAccount();
  const p = account.data?.user;
  const update = useUpdateProfile();
  const signOutAll = useSignOutEverywhere();
  const deleteAccount = useDeleteAccount();
  const { theme, setTheme } = useTheme();
  const [confirm, setConfirm] = useState<"sessions" | "delete" | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const pick = () => file.current?.click();

  if (!p) return <SettingsPage title="Profile" lead={account.error?.message}>{!account.error && <SkeletonFields count={5} label="Loading your profile" />}</SettingsPage>;

  const stored = p.prefs ?? {};
  const tz = stored.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timezones = TIMEZONES.some((t) => t.value === tz) ? TIMEZONES : [{ value: tz, label: tz.replace(/_/g, " ") }, ...TIMEZONES];
  const prefs = { timezone: tz, workStart: stored.workStart || "09:00", workEnd: stored.workEnd || "17:00", workdays: stored.workdays ?? DEFAULT_DAYS, reduceMotion: !!stored.reduceMotion };
  // Keep the settings saved elsewhere (like notification emails) when changing these.
  const setPrefs = (patch: Partial<typeof prefs>) => update.mutate({ prefs: { ...stored, ...prefs, ...patch } });

  return (
    <SettingsPage title="Profile" lead="How you appear to your team and to agents.">
      <motion.div
        variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: springSoft } }}
        className="flex flex-col items-start gap-4 @[520px]:flex-row @[520px]:items-center @[520px]:gap-5"
      >
        <button type="button" onClick={pick} aria-label="Change photo" className="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
          <PersonAvatar user={p} size={64} />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[rgb(20_20_20/0.32)] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            <PencilSimple size={16} />
          </span>
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[20px] font-semibold tracking-[-0.02em]">{p.name || p.email}</span>
          <span className="truncate text-muted">
            {p.title && (
              <>
                {p.title}
                <span className="text-ghost"> · </span>
              </>
            )}
            {p.email}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="soft" size="sm" onClick={pick}>
            {p.avatar ? "Change photo" : "Add a photo"}
          </Button>
          <AnimatePresence initial={false}>
            {p.avatar && (
              <motion.span initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -4 }}>
                <Button variant="quiet" size="sm" onClick={() => update.mutate({ avatar: "" }, { onSuccess: () => toast.success("Photo removed") })}>
                  Remove
                </Button>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const avatar = await photoToDataURL(f);
              update.mutate({ avatar }, { onSuccess: () => toast.success("Photo updated") });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "That photo couldn't be read. Try another one.");
            }
          }}
        />
      </motion.div>

      <Section title="Personal details">
        <Row label="Name" htmlFor="name">
          <TextField id="name" value={p.name} onSave={(name) => name.trim() && update.mutate({ name }, { onSuccess: () => saved("Name") })} />
        </Row>
        <Row label="Role" hint="Shown next to your name, so teammates know what you do." htmlFor="role">
          <TextField id="role" value={p.title} placeholder="e.g. Head of Marketing" onSave={(title) => update.mutate({ title }, { onSuccess: () => saved("Role") })} />
        </Row>
        <Row label="Email" hint="You sign in with this address. It can't be changed yet." htmlFor="email">
          <TextField id="email" value={p.email} readOnly />
        </Row>
      </Section>

      <Section title="Working hours" hint="So your team knows when you're around.">
        <Row label="Timezone">
          <SelectMenu label="Timezone" value={prefs.timezone} options={timezones} onChange={(timezone) => setPrefs({ timezone })} className={CONTROL_W} />
        </Row>
        <Row label="Hours">
          <div className={cn("flex items-center gap-2", CONTROL_W)}>
            <SelectMenu label="Start" value={prefs.workStart} options={HOURS} onChange={(workStart) => setPrefs({ workStart })} className="min-w-0 flex-1" />
            <span className="text-faint">to</span>
            <SelectMenu label="End" value={prefs.workEnd} options={HOURS} onChange={(workEnd) => setPrefs({ workEnd })} className="min-w-0 flex-1" />
          </div>
        </Row>
        <Row label="Days" hint={`${prefs.workdays.length} ${prefs.workdays.length === 1 ? "day" : "days"} a week`}>
          <div className={cn("grid grid-cols-7 gap-1", CONTROL_W)}>
            {DAYS.map((d) => {
              const on = prefs.workdays.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPrefs({ workdays: on ? prefs.workdays.filter((x) => x !== d) : DAYS.filter((x) => x === d || prefs.workdays.includes(x)) })}
                  className={cn(
                    "h-9 rounded-[8px] text-[12px] font-medium transition-[background-color,color,transform] active:scale-95 sm:h-8",
                    on ? "bg-accent-soft text-accent-ink" : "bg-hover-soft text-muted hover:bg-hover hover:text-ink-2",
                  )}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </Row>
      </Section>

      <Section title="Preferences">
        <Row label="Theme" hint="Saved on this device.">
          <SegmentedControl
            label="Theme"
            value={(theme as "light" | "dark" | "system") ?? "light"}
            onChange={setTheme}
            className={CONTROL_W}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
        </Row>
        <ToggleRow
          label="Simple mode"
          hint="No AI: new projects start from a name, dates and your own breakdown, like a regular project tool, and tasks you add are yours. Agents you already have keep working."
          checked={!!stored.nonAi}
          onChange={(nonAi) => update.mutate({ prefs: { ...stored, ...prefs, nonAi } })}
        />
        <ToggleRow
          label="Reduce motion"
          hint="Turns off movement and slide animations on every device you sign in on. Your device setting is also respected."
          checked={prefs.reduceMotion}
          onChange={(reduceMotion) => {
            document.documentElement.classList.toggle("reduce-motion", reduceMotion);
            setPrefs({ reduceMotion });
          }}
        />
      </Section>

      <Section title="Account">
        <Row label="Sign out everywhere" hint="Ends your sessions on every device, this one too." inline>
          <Button variant="soft" size="sm" onClick={() => setConfirm("sessions")}>
            Sign out all
          </Button>
        </Row>
        <Row label="Delete account" hint="Removes you from every workspace. Workspaces where you're the only person are deleted too. This can't be undone." inline>
          <Button variant="ghost" size="sm" className={DANGER_TEXT} onClick={() => setConfirm("delete")}>
            Delete
          </Button>
        </Row>
      </Section>

      <Confirm
        open={confirm === "sessions"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="Sign out everywhere?"
        body="You'll need to sign in again on each device, including this one."
        action="Sign out all"
        onConfirm={() => signOutAll.mutate()}
      />
      <Confirm
        open={confirm === "delete"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="Delete your account?"
        body="Your tasks stay with their workspaces, unassigned. Your profile, sessions and any workspace where you're the only person are removed for good."
        action="Delete account"
        confirmWord="DELETE"
        onConfirm={() => deleteAccount.mutate()}
      />
    </SettingsPage>
  );
}

/* ---------------- Notifications ---------------- */

export function NotificationSettings() {
  const account = useAccount();
  const admin = useIsAdmin();
  const update = useUpdateProfile();
  const p = account.data?.user;
  if (!p) return <SettingsPage title="Notifications" lead={account.error?.message}>{!account.error && <SkeletonFields count={5} label="Loading notifications" />}</SettingsPage>;

  const stored = p.prefs ?? {};
  const email = stored.email ?? {};
  const on = (k: EmailKind) => email[k] !== false;
  const setEmail = (patch: ApiEmailPrefs) => update.mutate({ prefs: { ...stored, email: { ...email, ...patch } } });
  const reminders = stored.reminders ?? {};
  const remindersOn = !reminders.off;
  const lead = reminders.daysBefore ?? 1;
  const setReminders = (patch: { off?: boolean; daysBefore?: number }) => update.mutate({ prefs: { ...stored, reminders: { ...reminders, ...patch } } });

  return (
    <SettingsPage title="Notifications" lead="Your inbox shows everything that involves you. Choose what also comes by email.">
      <Section title="Email">
        <ToggleRow label="Email me" hint={`Sent to ${p.email}, one email per update.`} checked={!email.off} onChange={(v) => setEmail({ off: !v })} />
        <AnimatePresence initial={false}>
          {!email.off && (
            <motion.div {...reveal}>
              <ToggleRow label="Someone assigns me a task" checked={on("assigned")} onChange={(assigned) => setEmail({ assigned })} />
              <ToggleRow label="Someone mentions me" hint="Including when an agent answers something you asked it." checked={on("mentioned")} onChange={(mentioned) => setEmail({ mentioned })} />
              <ToggleRow label="Someone comments on my task" checked={on("commented")} onChange={(commented) => setEmail({ commented })} />
              <ToggleRow label="Someone else finishes my task" checked={on("completed")} onChange={(completed) => setEmail({ completed })} />
              <ToggleRow
                label="Reminders about my tasks"
                hint="Before they're due and when they're overdue, with what a slip would hold up."
                checked={on("reminders") && remindersOn}
                onChange={(reminders) => setEmail({ reminders })}
              />
              <ToggleRow
                label="High-priority tasks that need me"
                hint="When someone makes one of your tasks high priority or urgent, and a nudge (at most weekly) if one hasn't started after two days."
                checked={on("priority")}
                onChange={(priority) => setEmail({ priority })}
              />
              {admin && (
                <ToggleRow
                  label="An agent needs approval"
                  hint="What it made, so you can approve from your inbox. Sent to admins."
                  checked={on("approvals")}
                  onChange={(approvals) => setEmail({ approvals })}
                />
              )}
              <ToggleRow
                label="Your week, on Mondays"
                hint="What's late or at risk, what's due, and what agents finished. Sent at 8:00 your time."
                checked={on("digest")}
                onChange={(digest) => setEmail({ digest })}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </Section>
      <Section title="Reminders">
        <ToggleRow
          label="Remind me before my tasks are due"
          hint="A reminder in your Inbox (and by email, if it's on) saying when it's due and what waits on it, again the morning it's due, and once more if it goes overdue. High-priority tasks are reminded at least two days ahead, urgent ones three."
          checked={remindersOn}
          onChange={(v) => setReminders({ off: !v })}
        />
        <AnimatePresence initial={false}>
          {remindersOn && (
            <motion.div {...reveal}>
              <Row label="When" hint="From 8:00, your time.">
                <SelectMenu
                  label="When"
                  value={String(lead)}
                  options={LEADS}
                  onChange={(v) => setReminders({ daysBefore: Number(v) })}
                  className={CONTROL_W}
                />
              </Row>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>
      <Section title="In the app">
        <p className="text-muted">
          Assignments, mentions, comments and reminders go to your Inbox. Decisions agents need from you go to Needs you. Both show a count in the sidebar.
        </p>
      </Section>
    </SettingsPage>
  );
}

type EmailKind = "assigned" | "mentioned" | "commented" | "completed" | "reminders" | "priority" | "approvals" | "digest";

const LEADS = [
  { value: "0", label: "The morning it's due" },
  { value: "1", label: "A day before" },
  { value: "2", label: "Two days before" },
  { value: "3", label: "Three days before" },
  { value: "7", label: "A week before" },
];

/* ---------------- Workspace ---------------- */

export function WorkspaceSettings() {
  const memberCount = useMembers().data?.length;
  const name = useWorkspaceName();
  const admin = useIsAdmin();
  const rename = useRenameWorkspace();
  const remove = useDeleteWorkspace();
  const [confirm, setConfirm] = useState(false);
  return (
    <SettingsPage title="General" lead="Settings that apply to everyone in this workspace.">
      <motion.div
        variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: springSoft } }}
        className="flex items-center gap-4"
      >
        <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-[16px] bg-accent-soft text-[22px] font-semibold text-accent-ink">
          {name.trim().charAt(0).toUpperCase() || "S"}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[20px] font-semibold tracking-[-0.02em]">{name || "Workspace"}</span>
          <span className="truncate text-muted tabular-nums">
            {memberCount === undefined ? "" : `${memberCount.toLocaleString()} ${memberCount === 1 ? "member" : "members"}`}
          </span>
        </div>
      </motion.div>

      <Section title="Details" hint={admin ? undefined : "Only admins can change these."}>
        <Row label="Name" hint="Everyone in the workspace sees it, and so do people you invite." htmlFor="ws-name">
          {name ? (
            <TextField
              id="ws-name"
              value={name}
              readOnly={!admin}
              onSave={(v) => v.trim() && v.trim() !== name && rename.mutate(v.trim(), { onSuccess: () => saved("Workspace name") })}
            />
          ) : (
            <Skeleton className="h-7 w-[200px] rounded-[8px]" />
          )}
        </Row>
        <Row label="Who can join" hint="People join by invite. Admins invite them from Members." inline>
          <a href="/settings/members" className="text-[12px] text-muted underline decoration-ghost underline-offset-[3px] hover:text-ink">
            Members
          </a>
        </Row>
      </Section>

      {admin && (
        <Section title="Danger zone">
          <Row label="Delete workspace" hint="Deletes every project, task, output and agent in it, for everyone. This can't be undone." inline>
            <Button variant="ghost" size="sm" className={DANGER_TEXT} onClick={() => setConfirm(true)}>
              Delete workspace
            </Button>
          </Row>
        </Section>
      )}

      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete ${name}?`}
        body="Everything in this workspace will be removed for everyone. You'll move to your next workspace, or set up a new one."
        action="Delete workspace"
        confirmWord={name}
        onConfirm={() => remove.mutate(name)}
      />
    </SettingsPage>
  );
}

/* ---------------- Agents and approvals ---------------- */

const STANDARD_RULES = ["publish", "email_outside", "spend", "delete"] as const;

export function AgentSettings() {
  const q = useAgentActivity();
  const agents = q.data?.agents ?? [];
  const rules = q.data?.rules ?? [];
  const admin = useIsAdmin();
  const update = useUpdateAgent();
  const pauseAll = usePauseAll();
  const setRules = useSetAgentRules();
  const [newRule, setNewRule] = useState("");
  const activeCount = agents.filter((ag) => !ag.paused).length;
  const allPaused = agents.length > 0 && activeCount === 0;
  const custom = rules.filter((r) => !(STANDARD_RULES as readonly string[]).includes(r));
  const toggleRule = (r: string, on: boolean) => setRules.mutate(on ? [...rules, r] : rules.filter((x) => x !== r));

  return (
    <SettingsPage title="Agents and approvals" lead="Rules for every agent in the workspace. Each agent can add its own on its page, never remove these.">
      <Section title="Work">
        <ToggleRow
          label="Pause all agents"
          hint={admin ? "Running steps finish, then they stop. Nothing new starts until you turn this off." : "Anyone can pause. Only admins can resume all agents."}
          checked={allPaused}
          disabled={pauseAll.isPending || (allPaused && !admin)}
          onChange={(v) => pauseAll.mutate(v)}
        />
      </Section>

      <Section
        title="Always ask a person before an agent"
        hint={admin ? "Agents get these rules with every task and stop to ask instead." : "Only admins can change these."}
      >
        {STANDARD_RULES.map((r) => (
          <ToggleRow key={r} label={ruleText(r)} checked={rules.includes(r)} disabled={!admin} onChange={(on) => toggleRule(r, on)} />
        ))}
        {custom.map((r) => (
          <Row key={r} label={r} inline>
            {admin && (
              <Button variant="quiet" size="sm" onClick={() => toggleRule(r, false)}>
                Remove
              </Button>
            )}
          </Row>
        ))}
        {admin && (
          <form
            className="flex h-10 items-center"
            onSubmit={(e) => {
              e.preventDefault();
              const r = newRule.trim();
              if (r && !rules.includes(r)) toggleRule(r, true);
              setNewRule("");
            }}
          >
            <input
              aria-label="Add a rule for every agent"
              value={newRule}
              maxLength={120}
              onChange={(e) => setNewRule(e.target.value)}
              placeholder="+ Add a rule, like “Posts on social media”, then Enter"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
            />
          </form>
        )}
      </Section>

      <Section
        title="Your agents"
        hint={q.data ? `${activeCount} of ${agents.length} active. Open an agent from Agents to change its job and rules.` : undefined}
      >
        {q.isPending && <SkeletonRows count={3} lead="icon" lines={2} label="Loading agents" />}
        {q.isSuccess && agents.length === 0 && (
          <Empty icon={AgentGlyph} title="No agents yet">
            Add one from Agents. Its job, tools and ask-first rules show up here.
          </Empty>
        )}
        {agents.map((ag) => (
          <div key={ag.id} className="flex min-h-14 items-center gap-3 py-2">
            <AgentMark size={18} muted={ag.paused} agent={ag} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn("font-medium transition-colors", ag.paused && "text-faint")}>{ag.name}</span>
              <span className="truncate text-[12px] text-faint">{ag.paused ? "Paused" : ag.now}</span>
            </span>
            <Switch checked={!ag.paused} onCheckedChange={(on) => update.mutate({ id: ag.id, paused: !on })} aria-label={`${ag.name} active`} />
          </div>
        ))}
      </Section>
    </SettingsPage>
  );
}
