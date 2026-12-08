"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict } from "date-fns";
import { CaretDown, DotsThree, Envelope, MagnifyingGlass, UserPlus, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/ui/identity";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { useMe, useMembers } from "@/hooks/api/use-workspace";
import { useAccount } from "@/hooks/api/use-auth";
import {
  useCancelInvite,
  useInvites,
  useRemoveMember,
  useResendInvite,
  useSendInvites,
  useSetInviteRole,
  useSetMemberRole,
} from "@/hooks/api/use-members";
import type { ApiInvite, ApiMember, ApiRole } from "@/lib/api/types";
import { rise, spring, springLayout } from "@/lib/motion";
import { Confirm, DANGER_TEXT, Section, SettingsPage } from "./settings-ui";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";

const ROLES: ApiRole[] = ["admin", "member", "guest"];
const LABEL: Record<ApiRole, string> = { admin: "Admin", member: "Member", guest: "Guest" };
const PLURAL: Record<ApiRole, string> = { admin: "Admins", member: "Members", guest: "Guests" };
const ROLE_HINT: Record<ApiRole, string> = {
  admin: "Can change settings, billing and agents",
  member: "Can work in every project",
  guest: "Only sees projects they're invited to",
};
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const ROW_H = 56;
/** A block that opens and closes in place. */
const REVEAL = { hidden: { opacity: 0, height: 0 }, show: { opacity: 1, height: "auto" } };

function ago(iso: string) {
  return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
}

/** Who you are here, and whether you can manage people. */
function useYou() {
  const me = useMe().data;
  const role = useAccount().data?.workspaces.find((w) => w.id === me?.workspaceId)?.role;
  return { id: me?.user.id, admin: role === "admin" };
}

/* ---------------- Page ---------------- */

export function MembersSettings() {
  const members = useMembers();
  const you = useYou();
  const invites = useInvites(you.admin);
  const [inviting, setInviting] = useState(false);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<ApiRole | "all">("all");
  const q = useDeferredValue(query.trim().toLowerCase());

  const list = useMemo(() => {
    const all = [...(members.data ?? [])];
    return all.sort((a, b) => (a.id === you.id ? -1 : b.id === you.id ? 1 : (a.name || a.email).localeCompare(b.name || b.email)));
  }, [members.data, you.id]);

  const counts = useMemo(() => {
    const c: Record<ApiRole, number> = { admin: 0, member: 0, guest: 0 };
    for (const m of list) c[m.role]++;
    return c;
  }, [list]);

  const shown = useMemo(
    () => list.filter((m) => (role === "all" || m.role === role) && (!q || `${m.name} ${m.email}`.toLowerCase().includes(q))),
    [list, role, q],
  );
  const filtered = !!q || role !== "all";
  const pending = invites.data ?? [];

  return (
    <SettingsPage
      title="Members"
      lead={
        members.data ? (
          <>
            <span className="tabular-nums">{list.length.toLocaleString()}</span> {list.length === 1 ? "person" : "people"} in this workspace. Agents
            aren&apos;t counted; you manage them in Agents.
          </>
        ) : (
          "People in this workspace."
        )
      }
      actions={
        you.admin && (
          <Button variant="accent" size="lg" onClick={() => setInviting(true)} className="w-full sm:w-auto">
            <UserPlus size={15} />
            Invite people
          </Button>
        )
      }
    >
      <AnimatePresence initial={false}>
        {pending.length > 0 && (
          // Named states, not inline values: the Section inside takes its own
          // hidden/show from the nearest parent that names them. With inline
          // values here it never heard "show" when invites loaded after the
          // page, and stayed invisible (an empty gap where the list should be).
          <motion.div key="invites" variants={REVEAL} initial="hidden" animate="show" exit="hidden" transition={spring} className="-my-6 overflow-hidden py-6">
            <PendingInvites invites={pending} />
          </motion.div>
        )}
      </AnimatePresence>

      <Section title="People">
        <div className="sticky top-12 z-10 -mx-1 flex flex-col gap-2 bg-bg px-1 pb-3 pt-1 md:top-0">
          <label className="flex h-10 items-center gap-2.5 rounded-[10px] bg-hover-soft px-3 transition-colors focus-within:bg-hover sm:h-9">
            <MagnifyingGlass size={15} className="shrink-0 text-faint" />
            <span className="sr-only">Search people</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder="Search by name or email"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
            />
            <AnimatePresence>
              {query && (
                <motion.button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="inline-flex size-6 items-center justify-center rounded-full text-faint hover:bg-selected hover:text-ink"
                >
                  <X size={12} />
                </motion.button>
              )}
            </AnimatePresence>
          </label>

          <div role="radiogroup" aria-label="Filter by role" className="-mx-1 flex min-w-0 gap-0.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {(["all", ...ROLES] as const).map((r) => {
              const on = role === r;
              const n = r === "all" ? list.length : counts[r];
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setRole(r)}
                  className={cn("relative flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium transition-colors", on ? "text-ink" : "text-muted hover:bg-hover-soft hover:text-ink-2")}
                >
                  {on && <motion.span layoutId="member-role-filter" transition={springLayout} className="absolute inset-0 rounded-[8px] bg-selected" />}
                  <span className="relative">{r === "all" ? "Everyone" : PLURAL[r]}</span>
                  <span className={cn("relative tabular-nums", on ? "text-muted" : "text-faint")}>{n.toLocaleString()}</span>
                </button>
              );
            })}
          </div>
        </div>

        {members.isPending ? (
          <SkeletonRows count={4} lead="avatar" lines={2} meta label="Loading people" />
        ) : members.error ? (
          <p className="py-10 text-center text-faint">{members.error.message}</p>
        ) : shown.length ? (
          <div role="list" aria-label="Workspace members">
            {shown.map((m) => (
              <div key={m.id} role="listitem" style={{ height: ROW_H }}>
                <PersonRow m={m} you={m.id === you.id} canManage={you.admin} />
              </div>
            ))}
          </div>
        ) : (
          <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col items-center gap-2 py-16 text-center">
            <span className="font-medium">No one matches{q ? ` "${query.trim()}"` : " this filter"}</span>
            <span className="text-faint">{you.admin ? "Try another name, or invite them." : "Try another name."}</span>
            {filtered && (
              <Button
                variant="soft"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setQuery("");
                  setRole("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </motion.div>
        )}
      </Section>

      {you.admin && (
        <InviteModal
          open={inviting}
          onOpenChange={setInviting}
          seed={EMAIL_RE.test(query.trim()) ? query.trim() : ""}
          members={list}
          invites={pending}
        />
      )}
    </SettingsPage>
  );
}

/* ---------------- People ---------------- */

function PersonRow({ m, you, canManage }: { m: ApiMember; you: boolean; canManage: boolean }) {
  const setRole = useSetMemberRole();
  const remove = useRemoveMember();
  const [removing, setRemoving] = useState(false);
  return (
    <div className="group -mx-2 flex h-full items-center gap-3 rounded-[10px] px-2 transition-colors hover:bg-hover-soft">
      <PersonAvatar user={m} size={32} />
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate font-medium">
          {m.name || m.email.split("@")[0]}
          {you && <span className="font-normal text-faint"> · you</span>}
        </span>
        <span className="truncate text-[12px] text-faint">{m.email}</span>
      </span>
      {canManage && !you ? (
        <RoleMenu
          role={m.role}
          onChange={(r) => r !== m.role && setRole.mutate({ id: m.id, role: r })}
          danger={{ label: "Remove from workspace", onSelect: () => setRemoving(true) }}
        />
      ) : (
        <span className="flex h-7 w-[92px] shrink-0 items-center justify-end px-2.5 text-[12px] text-faint">{LABEL[m.role]}</span>
      )}
      <Confirm
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${m.name || m.email}?`}
        body="They lose access to every project right away. Their tasks and comments stay."
        action="Remove"
        onConfirm={() => remove.mutate(m.id)}
      />
    </div>
  );
}

function RoleMenu({ role, onChange, danger }: { role: ApiRole; onChange: (r: ApiRole) => void; danger?: { label: string; onSelect: () => void } }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={`Role: ${LABEL[role]}`}
          className="flex h-7 w-[92px] shrink-0 items-center justify-end gap-1 rounded-[7px] px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-hover data-[state=open]:bg-hover"
        >
          {LABEL[role]}
          <CaretDown size={10} className="text-faint" />
        </button>
      </MenuTrigger>
      <MenuContent align="end" className="w-[264px]">
        <MenuLabel>Role</MenuLabel>
        {ROLES.map((r) => (
          <MenuItem key={r} checked={role === r} onSelect={() => onChange(r)} className="h-auto py-1.5">
            <span className="flex flex-col leading-tight">
              <span>{LABEL[r]}</span>
              <span className="text-[11px] text-faint">{ROLE_HINT[r]}</span>
            </span>
          </MenuItem>
        ))}
        {danger && (
          <>
            <MenuSeparator />
            <MenuItem danger onSelect={danger.onSelect}>
              {danger.label}
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}

/* ---------------- Pending invites ---------------- */

function PendingInvites({ invites }: { invites: ApiInvite[] }) {
  const resend = useResendInvite();
  const cancel = useCancelInvite();
  const setRole = useSetInviteRole();
  return (
    <Section title="Pending invites" hint={`${invites.length} waiting to be accepted. Invites expire after 14 days.`}>
      <AnimatePresence initial={false}>
        {invites.map((i) => (
          <motion.div
            key={i.id}
            layout
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: ROW_H }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring}
            className="overflow-hidden"
          >
            <div className="group -mx-2 flex h-full items-center gap-3 rounded-[10px] px-2 transition-colors hover:bg-hover-soft">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-hover text-faint">
                <Envelope size={15} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate font-medium">{i.email}</span>
                <span className="truncate text-[12px] text-faint">
                  Invited {ago(i.createdAt)}
                  {i.invitedBy && ` by ${i.invitedBy}`}
                </span>
              </span>
              <RoleMenu role={i.role} onChange={(r) => r !== i.role && setRole.mutate({ id: i.id, role: r })} />
              <Menu>
                <MenuTrigger asChild>
                  <Button variant="quiet" size="icon-sm" aria-label={`More for ${i.email}`} className="size-7">
                    <DotsThree size={16} />
                  </Button>
                </MenuTrigger>
                <MenuContent align="end">
                  <MenuItem onSelect={() => resend.mutate(i.id)}>Resend invite</MenuItem>
                  <MenuSeparator />
                  <MenuItem danger onSelect={() => cancel.mutate(i.id)}>
                    Cancel invite
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </Section>
  );
}

/* ---------------- Invite modal ---------------- */

type ModalProps = { open: boolean; onOpenChange: (v: boolean) => void; seed: string; members: ApiMember[]; invites: ApiInvite[] };

function InviteModal({ open, onOpenChange, ...rest }: ModalProps) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Invite people" description="Add emails separated by commas or spaces. Everyone gets the same role; you can change it later.">
      {open && <InviteForm {...rest} onDone={() => onOpenChange(false)} />}
    </Modal>
  );
}

function InviteForm({ seed, members, invites, onDone }: Omit<ModalProps, "open" | "onOpenChange"> & { onDone: () => void }) {
  const sendInvites = useSendInvites();
  const [emails, setEmails] = useState<string[]>(seed ? [seed.toLowerCase()] : []);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<ApiRole>("member");
  const input = useRef<HTMLInputElement>(null);

  const memberEmails = useMemo(() => new Set(members.map((m) => m.email)), [members]);
  const pendingEmails = useMemo(() => new Set(invites.map((i) => i.email)), [invites]);
  // Inviting someone again is allowed: it sends a fresh link.
  const status = (e: string) => (!EMAIL_RE.test(e) ? "invalid" : memberEmails.has(e) ? "member" : pendingEmails.has(e) ? "again" : "ok");

  const add = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((x) => x.trim().toLowerCase().replace(/^<|>$/g, "")).filter(Boolean);
    if (!parts.length) return;
    setEmails((cur) => [...cur, ...parts.filter((x) => !cur.includes(x))]);
    setDraft("");
  };
  const all = draft.trim() ? [...emails, ...draft.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)] : emails;
  const ready = all.filter((e) => status(e) === "ok" || status(e) === "again").slice(0, 50);
  const problems = all.length - ready.length;

  const send = () => {
    if (!ready.length) {
      input.current?.focus();
      return;
    }
    sendInvites.mutate({ emails: ready, role }, { onSuccess: onDone });
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div
        onClick={() => input.current?.focus()}
        className="flex min-h-[96px] cursor-text flex-wrap content-start gap-1.5 rounded-[12px] bg-hover-soft p-2 transition-colors focus-within:bg-hover"
      >
        <AnimatePresence initial={false}>
          {emails.map((e) => {
            const st = status(e);
            return (
              <motion.span
                key={e}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={spring}
                title={st === "invalid" ? "Not a valid email" : st === "member" ? "Already in the workspace" : st === "again" ? "Already invited: sends a new link" : undefined}
                className={cn(
                  "inline-flex h-7 max-w-full items-center gap-1 rounded-[7px] pl-2 pr-1 text-[12px]",
                  (st === "ok" || st === "again") && "bg-bg text-ink",
                  st === "invalid" && "bg-[#FDECEA] text-[#B42318] dark:bg-[#3A1D1A] dark:text-[#F97066]",
                  st === "member" && "bg-bg text-faint line-through",
                )}
              >
                <span className="truncate">{e}</span>
                <button
                  type="button"
                  aria-label={`Remove ${e}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setEmails((cur) => cur.filter((x) => x !== e));
                  }}
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] opacity-60 transition-opacity hover:bg-hover hover:opacity-100"
                >
                  <X size={10} />
                </button>
              </motion.span>
            );
          })}
        </AnimatePresence>
        <input
          ref={input}
          autoFocus
          type="text"
          inputMode="email"
          autoComplete="off"
          aria-label="Email addresses"
          value={draft}
          placeholder={emails.length ? "Add more" : "name@company.com, another@company.com"}
          onChange={(e) => {
            const v = e.target.value;
            if (/[\s,;]$/.test(v)) add(v);
            else setDraft(v);
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[\s,;]/.test(text.trim())) {
              e.preventDefault();
              add(draft + text);
            }
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === "Tab") && draft.trim()) {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Enter" && !draft.trim() && !e.metaKey) {
              e.preventDefault();
              send();
            } else if (e.key === "Backspace" && !draft && emails.length) {
              setEmails((cur) => cur.slice(0, -1));
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
          className="h-7 min-w-[160px] flex-1 bg-transparent px-1 text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-muted">Role</span>
        <div role="radiogroup" aria-label="Role for new people" className="grid grid-cols-1 gap-1 sm:grid-cols-3">
          {ROLES.map((r) => {
            const on = role === r;
            return (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setRole(r)}
                className={cn("relative flex flex-col items-start gap-0.5 rounded-[10px] px-3 py-2.5 text-left transition-colors", on ? "text-accent-ink" : "text-ink hover:bg-hover-soft")}
              >
                {on && <motion.span layoutId="invite-role" transition={springLayout} className="absolute inset-0 rounded-[10px] bg-accent-soft" />}
                <span className="relative font-medium">{LABEL[r]}</span>
                <span className={cn("relative text-[11px] leading-snug", on ? "text-accent-ink/80" : "text-faint")}>{ROLE_HINT[r]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <span className="flex-1 text-[12px] text-faint tabular-nums">
          {ready.length ? `${ready.length} ${ready.length === 1 ? "invite" : "invites"} ready` : "No emails yet"}
          {problems > 0 && <span className={DANGER_TEXT}> · {problems} will be skipped</span>}
        </span>
        <div className="flex flex-col-reverse gap-1.5 sm:flex-row">
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" disabled={!ready.length || sendInvites.isPending}>
            {sendInvites.isPending ? "Sending…" : ready.length > 1 ? `Send ${ready.length} invites` : "Send invite"}
          </Button>
        </div>
      </div>
    </form>
  );
}
