"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Check, X } from "@/components/ui/icons";
import { BrandLogo, type Brand } from "@/components/integrations/brand-logos";
import { Button } from "@/components/ui/button";
import { CloseButton, Sheet } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useChooseGitHub, useConnect, useDisconnect, useIntegrations } from "@/hooks/api/use-integrations";
import { qk } from "@/lib/query-client";
import { useIsAdmin, useIsGuest } from "@/hooks/api/use-workspace";
import type { ApiIntegration, ToolProvider } from "@/services";
import { rise, spring } from "@/lib/motion";
import { type } from "@/components/ui/page";
import { Confirm, DANGER_TEXT, Section, SettingsPage } from "./settings-ui";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";

/** A tool's mark: its logo, or letters on its brand color for tools without one here. */
type Mark = { brand: Brand } | { letters: string; bg: string };

type Tool = {
  name: string;
  /** What agents can do with it, in one line. */
  what: string;
  mark: Mark;
  can: string[];
  cant: string[];
  /** Who it signs in with, for the button. */
  provider: string;
};

/** Tools Squircle connects to today. */
export const TOOLS: Record<ToolProvider, Tool> = {
  gmail: {
    name: "Gmail",
    what: "Agents draft emails and send them from you, after you approve each one.",
    mark: { brand: "gmail" },
    provider: "Google",
    can: ["Send an email you approved, from your address", "Save an email as a draft in your Gmail", "Keep a copy in your Sent folder"],
    cant: ["Read your inbox or past emails", "Send anything you haven't approved", "Change or delete your emails"],
  },
  calendar: {
    name: "Google Calendar",
    what: "Your events show on your Squircle calendar, and agents suggest meetings that go on your calendar once you approve.",
    mark: { brand: "googleCalendar" },
    provider: "Google",
    can: ["Show your events on your Squircle calendar, to you only", "Add an event you approved, with invites from you", "Tell agents when you're busy (never what the events are)"],
    cant: ["Show your events to anyone else", "Change or delete your events", "Add anything you haven't approved"],
  },
  google: {
    name: "Google Drive",
    what: "Bring files into projects, and save agents' work as Google Docs and Sheets.",
    mark: { brand: "googleDrive" },
    provider: "Google",
    can: ["Copy the files you pick into a project", "Create a new Google Doc or Sheet when work is saved there"],
    cant: ["Edit, move or delete files already in Drive", "Browse Drive on its own"],
  },
  slack: {
    name: "Slack",
    what: "Post updates and finished work to channels.",
    mark: { brand: "slack" },
    provider: "Slack",
    can: ["Post to the channels you pick", "Join a public channel the first time it posts there"],
    cant: ["Read messages or DMs", "Post in private channels it wasn't invited to"],
  },
  microsoft: {
    name: "Microsoft 365",
    what: "For Outlook users: agents' emails and events go out from your Outlook once you approve, and work saves to Word and Excel in your OneDrive.",
    mark: { brand: "microsoft" },
    provider: "Microsoft",
    can: ["Send an email you approved, from your Outlook", "Show your Outlook events on your Squircle calendar, to you only", "Add an event you approved to your Outlook calendar, with invites", "Save work as a Word or Excel file in a Squircle folder in your OneDrive"],
    cant: ["Read your mail", "Show your events to anyone else", "Send anything you haven't approved", "Change or delete files already in OneDrive"],
  },
  notion: {
    name: "Notion",
    what: "Bring Notion pages into projects, and save agents' work as new pages.",
    mark: { brand: "notion" },
    provider: "Notion",
    can: ["Read the pages you share with it when connecting", "Copy a page into a project as a file", "Create a new page under a page you shared"],
    cant: ["See pages you didn't share with it", "Change or delete existing pages"],
  },
  github: {
    name: "GitHub",
    what: "Code tasks get their own branch. Watch the changes live, then review and merge the pull request.",
    mark: { brand: "github" },
    provider: "GitHub",
    can: ["Create a branch for each code task", "Show a branch's changes, checks and review comments", "Open the pull request your agent asks for", "Start a GitHub Actions run, if you turn it on"],
    cant: ["Use repositories you didn't pick when installing", "Merge pull requests or push code itself", "Reach your agents' computers"],
  },
};

/** On the way: shown so people know what's coming, not connectable yet. */
const LATER: { name: string; what: string; mark: Mark; personal: boolean }[] = [
  { name: "LinkedIn", what: "Publish posts to your profile after you approve them.", mark: { letters: "in", bg: "#0A66C2" }, personal: true },
  { name: "Google Calendar", what: "See meetings and let agents find free time.", mark: { brand: "googleCalendar" }, personal: true },
  { name: "GitHub", what: "Code tasks become pull requests you review and merge.", mark: { brand: "github" }, personal: false },
  { name: "X", what: "Post to the company account after approval.", mark: { letters: "X", bg: "#1A1A1A" }, personal: false },
  { name: "Notion", what: "Bring Notion pages into projects.", mark: { brand: "notion" }, personal: false },
];

const ERRORS: Record<string, string> = {
  cancelled: "You cancelled before allowing access.",
  expired: "That took too long. Try connecting again.",
  not_granted: "Some access wasn't allowed. Connect again and tick every box Google shows.",
  admins_only: "Only workspace admins can connect workspace tools.",
  forbidden: "Guests can't connect tools.",
  unreachable: "Squircle couldn't reach its server. Try again in a moment.",
  no_installation: "The Squircle app isn't installed on a GitHub account you can use yet. Install it, or ask an owner of the organization.",
  provider_failed: "The tool didn't answer. Try again in a moment.",
};

type GitHubChoice = { token: string; accounts: { id: number; account: string }[] };

export function MarkTile({ mark, size = 36, muted }: { mark: Mark; size?: number; muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center bg-hover", muted && "opacity-55 grayscale-[35%]")}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
    >
      {"brand" in mark ? (
        <BrandLogo brand={mark.brand} size={Math.round(size * 0.5)} />
      ) : (
        <span
          className="inline-flex items-center justify-center font-bold text-white"
          style={{ width: Math.round(size * 0.55), height: Math.round(size * 0.55), borderRadius: Math.round(size * 0.14), background: mark.bg, fontSize: Math.round(size * 0.3) }}
        >
          {mark.letters}
        </span>
      )}
    </span>
  );
}

/** Kept for places that show an integration tile by brand. */
export function IntegrationMarkTile({ mark, size, muted }: { mark: Brand; size?: number; muted?: boolean }) {
  return <MarkTile mark={{ brand: mark }} size={size} muted={muted} />;
}

/**
 * Shows how a connection attempt went when the tool sends the browser back
 * here. For GitHub that can also be "waiting for an owner to approve", or a
 * choice of accounts when the app is installed on more than one.
 */
function useReturnNotice(onChoose: (c: GitHubChoice) => void) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  useEffect(() => {
    const connected = params.get("connected");
    const pending = params.get("pending");
    const error = params.get("error");
    if (!connected && !error && !pending) return;
    if (connected === "github-check") {
      // Back from GitHub's own pages (like an owner approving a request): show where it stands now.
      qc.invalidateQueries({ queryKey: qk.integrations });
    } else if (connected && TOOLS[connected as ToolProvider]) toast.success(`${TOOLS[connected as ToolProvider].name} connected`);
    else if (pending === "github") toast.success("Request sent to the organization's owners. GitHub connects by itself once one of them approves it.");
    else if (pending === "github-choose") {
      const accounts = (params.get("accounts") ?? "")
        .split(",")
        .map((a) => {
          const [id, ...name] = a.split(":");
          return { id: Number(id), account: name.join(":") };
        })
        .filter((a) => a.id > 0);
      const token = params.get("token") ?? "";
      if (token && accounts.length) onChoose({ token, accounts });
    } else if (error) {
      const tool = TOOLS[params.get("tool") as ToolProvider]?.name ?? "the tool";
      toast.error(ERRORS[error] ?? `We couldn't connect ${tool}. Try again.`);
    }
    router.replace(pathname, { scroll: false });
  }, [params, router, pathname, qc, onChoose]);
}

export function IntegrationSettings() {
  const [choice, setChoice] = useState<GitHubChoice | null>(null);
  useReturnNotice(setChoice);
  const { data, isPending, isError } = useIntegrations();
  const githubRequest = data?.requests?.github;
  const admin = useIsAdmin();
  const guest = useIsGuest();
  const [openId, setOpenId] = useState<ToolProvider | null>(null);

  const conns = new Map((data?.integrations ?? []).map((i) => [i.provider, i]));
  const offered = (data?.available ?? []).filter((p) => TOOLS[p]);
  const personal = new Set(data?.personal ?? []);
  const mine = offered.filter((p) => personal.has(p));
  const team = offered.filter((p) => !personal.has(p));

  const rows = (items: ToolProvider[], canConnect: boolean) =>
    items.map((p) => {
      const t = TOOLS[p];
      const conn = conns.get(p);
      return (
        <motion.div key={p} variants={rise} initial="hidden" animate="show" transition={spring}>
          <div className="-mx-2 flex min-h-[64px] items-center gap-3.5 rounded-[12px] px-2 py-2 transition-colors hover:bg-hover-soft">
            <button type="button" onClick={() => setOpenId(p)} className="flex min-w-0 flex-1 items-center gap-3.5 rounded-[10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
              <MarkTile mark={t.mark} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium">{t.name}</span>
                <span className="line-clamp-2 text-[12px] leading-snug text-faint sm:line-clamp-1">
                  {conn?.account ? `Connected as ${conn.account}` : p === "github" && githubRequest ? `Waiting for an owner to approve · asked by ${githubRequest.login}` : t.what}
                </span>
              </span>
            </button>
            {conn ? (
              <button type="button" onClick={() => setOpenId(p)} className="flex shrink-0 items-center gap-1.5 rounded-[7px] px-2 py-1 text-[12px] text-success-ink transition-colors hover:bg-hover">
                <span className="size-1.5 rounded-full bg-success" />
                Connected
              </button>
            ) : p === "github" && githubRequest ? (
              <button type="button" onClick={() => setOpenId(p)} className="flex shrink-0 items-center gap-1.5 rounded-[7px] px-2 py-1 text-[12px] text-warn-ink transition-colors hover:bg-hover">
                <span className="size-1.5 rounded-full bg-warn-ink" />
                Waiting for approval
              </button>
            ) : canConnect ? (
              <Button variant="soft" size="sm" onClick={() => setOpenId(p)} className="shrink-0">
                Connect
              </Button>
            ) : null}
          </div>
        </motion.div>
      );
    });

  const later = (personalOnes: boolean) =>
    LATER.filter((t) => t.personal === personalOnes && !offered.some((p) => TOOLS[p].name === t.name)).map((t) => (
      <div key={t.name} className="-mx-2 flex min-h-[64px] items-center gap-3.5 px-2 py-2">
        <MarkTile mark={t.mark} muted />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium text-muted">{t.name}</span>
          <span className="line-clamp-2 text-[12px] leading-snug text-faint sm:line-clamp-1">{t.what}</span>
        </span>
        <span className="shrink-0 px-2 text-[12px] text-ghost">Coming soon</span>
      </div>
    ));

  return (
    <SettingsPage
      title="Connections"
      lead="The tools your agents can work in. An agent only uses a tool you've allowed it to, and it asks a person before anything leaves the workspace."
    >
      {isPending ? (
        <SkeletonRows count={5} lead="icon" lines={2} label="Loading connections" />
      ) : isError ? (
        <p className="text-muted">Couldn&apos;t load connections. Try again in a moment.</p>
      ) : guest ? (
        <p className="text-muted">Guests can&apos;t connect tools. The team&apos;s agents use them on shared projects.</p>
      ) : (
        <>
          <Section title="Your accounts" hint="Only you can connect these. When an agent acts here it acts as you, so it always asks you first.">
            {rows(mine, true)}
            {later(true)}
          </Section>
          <Section title="Workspace tools" hint={admin ? "Connected once and shared with the team's agents. Guests never get them." : "Connected by an admin and shared with the team's agents."}>
            {rows(team, admin)}
            {later(false)}
          </Section>
          {offered.length === 0 && <p className="text-muted">No tools are set up on this Squircle server yet.</p>}
        </>
      )}

      <ToolSheet
        provider={openId}
        conn={openId ? conns.get(openId) : undefined}
        personal={openId ? personal.has(openId) : false}
        canManage={openId ? personal.has(openId) || admin : false}
        request={openId === "github" ? githubRequest : undefined}
        onClose={() => setOpenId(null)}
      />
      <GitHubChooser choice={choice} onClose={() => setChoice(null)} />
    </SettingsPage>
  );
}

function ToolSheet({
  provider,
  conn,
  personal,
  canManage,
  request,
  onClose,
}: {
  provider: ToolProvider | null;
  conn?: ApiIntegration;
  personal: boolean;
  canManage: boolean;
  /** GitHub: an install waiting for an organization owner to approve it. */
  request?: { login: string; createdAt: string };
  onClose: () => void;
}) {
  const t = provider ? TOOLS[provider] : null;
  const connect = useConnect();
  const disconnect = useDisconnect();
  const [confirm, setConfirm] = useState(false);
  const by = conn?.connectedBy.kind === "person" ? conn.connectedBy : null;

  return (
    <>
      <Sheet
        open={!!t}
        onOpenChange={(o) => !o && onClose()}
        title={t ? (conn ? t.name : `Connect ${t.name}`) : "Connection"}
        className="sm:w-[min(480px,100vw)]"
        header={
          <div className="flex shrink-0 justify-end px-3 pt-3">
            <CloseButton />
          </div>
        }
      >
        {t && provider && (
          <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col gap-8 px-5 pb-10 pt-1 sm:px-8 sm:pt-2">
            <div className="flex items-center gap-3.5">
              <MarkTile mark={t.mark} size={48} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className={type.detail}>{conn ? t.name : `Connect ${t.name}`}</h2>
                <span className="text-[12px] text-faint">{personal ? "Your account · only you can connect it" : "Workspace tool · connected by an admin"}</span>
              </div>
            </div>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-[12px] text-faint">Squircle can</h3>
              {t.can.map((a) => (
                <span key={a} className="flex items-start gap-2.5">
                  <Check size={14} weight="bold" className="mt-[3px] shrink-0 text-success" />
                  {a}
                </span>
              ))}
            </section>
            <section className="flex flex-col gap-2.5">
              <h3 className="text-[12px] text-faint">Squircle can&apos;t</h3>
              {t.cant.map((a) => (
                <span key={a} className="flex items-start gap-2.5 text-muted">
                  <X size={14} className="mt-[3px] shrink-0 text-ghost" />
                  {a}
                </span>
              ))}
            </section>

            <div className="flex flex-col gap-1 rounded-[12px] bg-hover-soft px-3.5 py-3">
              <span className="font-medium">Every action asks first</span>
              <span className="text-muted">
                An agent proposes, you see exactly what will happen in Needs you, and nothing runs until you approve. Choose which agents may use {t.name} on the Agents page.
              </span>
            </div>

            {conn && (
              <section className="flex flex-col gap-1">
                <h3 className="text-[12px] text-faint">Connected account</h3>
                <span className="font-medium">{conn.account || t.name}</span>
                <span className="text-[12px] text-faint">
                  {by && !personal ? `Connected by ${by.name} · ` : ""}
                  {format(parseISO(conn.connectedAt), "MMM d")}
                </span>
              </section>
            )}

            {!conn && request && (
              <section className="flex flex-col gap-1 rounded-[12px] bg-hover-soft px-3.5 py-3">
                <span className="font-medium">Waiting for an owner to approve</span>
                <span className="text-muted">
                  {request.login} asked to install the Squircle app on {format(parseISO(request.createdAt), "MMM d")}. GitHub connects here by itself as soon as an owner of the
                  organization approves it. If they already did, link it below.
                </span>
              </section>
            )}

            {canManage ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {conn ? (
                  <>
                    <Button variant="soft" onClick={() => connect.mutate(provider)} disabled={connect.isPending}>
                      Reconnect
                    </Button>
                    <Button variant="ghost" className={cn("justify-center sm:justify-start", DANGER_TEXT)} onClick={() => setConfirm(true)}>
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button variant={request ? "soft" : "accent"} size="lg" className="gap-2" onClick={() => connect.mutate(provider)} disabled={connect.isPending}>
                    {"brand" in t.mark && <BrandLogo brand={t.mark.brand} size={15} />}
                    {connect.isPending ? "Opening…" : request ? "Install again" : `Continue to ${t.provider}`}
                  </Button>
                )}
                {/* The app may already be installed on GitHub (earlier, or approved by an owner) while
                    Squircle shows it as not connected: sign in with GitHub to link it. */}
                {provider === "github" && (
                  <Button variant={request ? "accent" : "ghost"} size="lg" onClick={() => connect.mutate({ provider, mode: "link" })} disabled={connect.isPending}>
                    {conn ? "Link a different installation" : "Already installed? Link it"}
                  </Button>
                )}
                {provider === "github" && !conn && request && (
                  <Button variant="ghost" size="lg" className={DANGER_TEXT} onClick={() => disconnect.mutate(provider, { onSuccess: () => toast.success("Request cancelled") })}>
                    Cancel request
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-faint">{conn ? "Only an admin can change this connection." : "Ask a workspace admin to connect it."}</p>
            )}
          </motion.div>
        )}
      </Sheet>
      <AnimatePresence>
        {confirm && (
          <Confirm
            open={confirm}
            onOpenChange={setConfirm}
            title={`Disconnect ${t?.name ?? ""}?`}
            body={personal ? "Agents can no longer act as you there until you connect it again." : "No agent can use it until it's connected again. Files and Docs already copied stay where they are."}
            action="Disconnect"
            onConfirm={() => {
              if (!provider) return;
              disconnect.mutate(provider, { onSuccess: () => toast.success(`Disconnected ${t?.name}`) });
              onClose();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/** The app is installed on more than one GitHub account: pick which this workspace uses. */
function GitHubChooser({ choice, onClose }: { choice: GitHubChoice | null; onClose: () => void }) {
  const choose = useChooseGitHub();
  return (
    <Sheet
      open={!!choice}
      onOpenChange={(o) => !o && onClose()}
      title="Which GitHub account?"
      className="sm:w-[min(420px,100vw)]"
      header={
        <div className="flex shrink-0 justify-end px-3 pt-3">
          <CloseButton />
        </div>
      }
    >
      <div className="flex flex-col gap-5 px-5 pb-10 pt-1 sm:px-8">
        <div className="flex flex-col gap-1">
          <h2 className={type.detail}>Which GitHub account?</h2>
          <p className="text-muted">The Squircle app is installed on more than one account you can use. Pick the one this workspace&apos;s projects live in.</p>
        </div>
        <div className="-mx-2 flex flex-col">
          {choice?.accounts.map((a) => (
            <button
              key={a.id}
              type="button"
              disabled={choose.isPending}
              onClick={() => choose.mutate({ token: choice.token, installationId: a.id }, { onSuccess: onClose })}
              className="flex min-h-12 items-center gap-3 rounded-[10px] px-2 text-left transition-colors hover:bg-hover-soft disabled:opacity-60"
            >
              <BrandLogo brand="github" size={18} />
              <span className="flex-1 font-medium">{a.account}</span>
              <span className="text-[12px] text-faint">Use this</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
