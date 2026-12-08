"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, LinkSimple, X } from "@/components/ui/icons";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/ui/identity";
import {
  useIsAdmin,
  useIsGuest,
  useMe,
  useMembers,
  useWorkspaceName,
} from "@/hooks/api/use-workspace";
import { useSendInvites } from "@/hooks/api/use-members";
import { projectGuestService } from "@/services";
import { qk } from "@/lib/query-client";
import { rise } from "@/lib/motion";
import { SkeletonRows } from "@/components/ui/skeleton";

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/**
 * Who can open a project. Admins and members see every project in the
 * workspace. Guests see only the projects shared with them here.
 */
export function ShareModal({
  open,
  onOpenChange,
  projectId,
  projectName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projectId: string;
  projectName: string;
}) {
  const members = useMembers().data ?? [];
  const meId = useMe().data?.user.id;
  const workspace = useWorkspaceName() || "this workspace";
  const admin = useIsAdmin();
  const guestViewer = useIsGuest();
  const qc = useQueryClient();
  const guestsQ = useQuery({
    queryKey: qk.projectGuests(projectId),
    queryFn: () => projectGuestService.list(projectId),
    enabled: open && !guestViewer,
  });
  const guests = guestsQ.data ?? [];
  const send = useSendInvites();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refresh = () =>
    qc.invalidateQueries({ queryKey: qk.projectGuests(projectId) });
  const add = useMutation({
    mutationFn: (userId: string) => projectGuestService.add(projectId, userId),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      projectGuestService.remove(projectId, userId),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const team = members.filter((m) => m.role !== "guest");
  const hasAccess = new Set(guests.map((g) => g.id));
  const otherGuests = members.filter(
    (m) => m.role === "guest" && !hasAccess.has(m.id),
  );

  const share = () => {
    const e = email.trim().toLowerCase();
    if (!EMAIL_RE.test(e)) return setError("Enter an email address.");
    const m = members.find((x) => x.email === e);
    if (m && m.role !== "guest")
      return setError(
        `${m.name || e} is a ${m.role} of ${workspace}, so they already see every project.`,
      );
    if (m && hasAccess.has(m.id))
      return setError(`${m.name || e} already has access.`);
    setError(null);
    if (m) return add.mutate(m.id, { onSuccess: () => setEmail("") });
    if (!admin)
      return setError(
        "Only admins can invite someone new. Ask one, or add a guest who's already in the workspace.",
      );
    send.mutate(
      { emails: [e], role: "guest", projectId },
      { onSuccess: () => setEmail("") },
    );
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("?")[0]!);
    } catch {
      /* clipboard can be blocked; still show feedback */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const name = (m: { name: string; email: string }) =>
    m.name || m.email.split("@")[0];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`Share ${projectName}`}
      className="min-w-xl"
      description={
        guestViewer
          ? `You're a guest in ${workspace}: you can see the projects shared with you.`
          : `Everyone on the ${workspace} team can open this project. Guests see it only if you add them here.`
      }
    >
      <div className="flex flex-col gap-5">
        {!guestViewer && (
          <form
            className="flex flex-col gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              share();
            }}
          >
            <div className="flex gap-1.5">
              <label htmlFor="share-invite" className="sr-only">
                Guest email
              </label>
              <input
                id="share-invite"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Add a guest by email"
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                className="h-9 min-w-0 flex-1 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none focus:bg-hover sm:text-[13px]"
              />
              <Button
                type="submit"
                variant="accent"
                size="lg"
                disabled={send.isPending || add.isPending}
              >
                {send.isPending || add.isPending ? "Sharing…" : "Share"}
              </Button>
            </div>
            <p
              className="text-[12px] text-faint"
              role={error ? "alert" : undefined}
            >
              {error ??
                "Guests see this project and nothing else. Someone new gets an email invite."}
            </p>
          </form>
        )}

        {!guestViewer && (
          <section className="flex flex-col">
            <span className="mb-1 text-[12px] text-faint">
              Guests with access
            </span>
            {guestsQ.isPending ? (
              <SkeletonRows count={2} lead="avatar" label="Loading guests" />
            ) : guests.length === 0 ? (
              <p className="py-2 text-faint">No guests yet.</p>
            ) : (
              <AnimatePresence initial={false}>
                {guests.map((g) => (
                  <motion.div
                    key={g.id}
                    variants={rise}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    layout
                    className="group flex min-h-12 items-center gap-3"
                  >
                    <PersonAvatar user={g} size={28} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{name(g)}</span>
                      <span className="truncate text-[12px] text-faint">
                        {g.email}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${name(g)} from this project`}
                      onClick={() => remove.mutate(g.id)}
                      className="inline-flex size-8 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    >
                      <X size={14} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            {otherGuests.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-faint">Other guests:</span>
                {otherGuests.map((g) => (
                  <Button
                    key={g.id}
                    variant="soft"
                    size="sm"
                    onClick={() => add.mutate(g.id)}
                    disabled={add.isPending}
                  >
                    + {name(g)}
                  </Button>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="flex flex-col">
          <span className="mb-1 text-[12px] text-faint">
            {team.length === 1
              ? "1 person on the team sees"
              : `${team.length} people on the team see`}{" "}
            every project
          </span>
          <div className="flex flex-wrap gap-1.5">
            {team.slice(0, 12).map((m) => (
              <span
                key={m.id}
                title={`${name(m)}${m.id === meId ? " (you)" : ""} · ${m.role === "admin" ? "Admin" : "Member"}`}
              >
                <PersonAvatar user={m} size={26} />
              </span>
            ))}
            {team.length > 12 && (
              <span className="self-center text-[12px] text-faint">
                +{team.length - 12}
              </span>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="soft" size="lg" onClick={copy}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={String(copied)}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="inline-flex items-center gap-1.5"
              >
                {copied ? (
                  <Check size={15} weight="bold" className="text-success-ink" />
                ) : (
                  <LinkSimple size={15} />
                )}
                {copied ? "Link copied" : "Copy link"}
              </motion.span>
            </AnimatePresence>
          </Button>
          <span className="text-[12px] text-faint">
            Works for the team and guests you&apos;ve added.
          </span>
          {admin && (
            <Link
              href="/settings/members"
              className="ml-auto text-[12px] text-muted underline decoration-ghost underline-offset-[3px] hover:text-ink"
            >
              Manage members
            </Link>
          )}
        </div>
      </div>
    </Modal>
  );
}
