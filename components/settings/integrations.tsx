"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Check, CaretRight } from "@/components/ui/icons";
import { BrandLogo, type Brand } from "@/components/integrations/brand-logos";
import { Button } from "@/components/ui/button";
import { CloseButton, Sheet } from "@/components/ui/dialog";
import { PersonAvatar } from "@/components/ui/identity";
import { useConnect, useDisconnect, useIntegrations } from "@/hooks/api/use-integrations";
import { useIsAdmin } from "@/hooks/api/use-workspace";
import type { ApiIntegration, ToolProvider } from "@/services";
import { rise, spring } from "@/lib/motion";
import { type } from "@/components/ui/page";
import { Confirm, DANGER_TEXT, Section, SettingsPage } from "./settings-ui";
import { cn } from "@/lib/utils";

/** Each tool is drawn with its own brand mark. */
type Mark = Brand;

type Tool = { id: string; name: string; what: string; mark: Mark; access: string[] };

/** Tools Squircle connects to today. */
const TOOLS: Record<ToolProvider, Tool> = {
  google: {
    id: "google",
    name: "Google Drive",
    what: "Bring Drive files into projects, and save agents' work as Google Docs.",
    mark: "googleDrive",
    access: ["Search Drive and copy the files you pick into a project", "Create a new Google Doc when you save work there", "Never edits, moves or deletes files already in Drive"],
  },
  slack: {
    id: "slack",
    name: "Slack",
    what: "Send agents' work to a Slack channel.",
    mark: "slack",
    access: ["See the names of your channels", "Post a message when someone sends work to a channel", "Join a public channel the first time it posts there"],
  },
};

/** On the way, not connectable yet. */
const LATER: Tool[] = [
  { id: "calendar", name: "Google Calendar", what: "Show meetings on the calendar and let agents find free time.", mark: "googleCalendar", access: [] },
  { id: "gmail", name: "Gmail", what: "Let agents draft emails. Sending always needs your OK.", mark: "gmail", access: [] },
  { id: "github", name: "GitHub", what: "Link pull requests to tasks so status updates itself.", mark: "github", access: [] },
  { id: "notion", name: "Notion", what: "Bring Notion pages into projects.", mark: "notion", access: [] },
];

const ERRORS: Record<string, string> = {
  cancelled: "You cancelled before allowing access.",
  expired: "That took too long. Try connecting again.",
  not_granted: "Drive access wasn't allowed. Connect again and tick the Drive boxes.",
  admins_only: "Only workspace admins can connect tools.",
  unreachable: "Squircle couldn't reach its server. Try again in a moment.",
};

export function IntegrationMarkTile({ mark, size = 36, muted }: { mark: Mark; size?: number; muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center bg-hover", muted && "opacity-55 grayscale-[35%]")}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
    >
      <BrandLogo brand={mark} size={Math.round(size * 0.5)} />
    </span>
  );
}

function Status({ connected }: { connected: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[12px]", connected ? "text-success-ink" : "text-faint")}>
      <span className={cn("size-1.5 rounded-full", connected ? "bg-success" : "bg-disabled")} />
      {connected ? "Connected" : "Not connected"}
    </span>
  );
}

/** Shows how a connection attempt went when Slack or Google sends the browser back here. */
function useReturnNotice() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const connected = params.get("connected") as ToolProvider | null;
    const error = params.get("error");
    if (!connected && !error) return;
    if (connected && TOOLS[connected]) toast.success(`${TOOLS[connected].name} connected`);
    else if (error) {
      const tool = TOOLS[params.get("tool") as ToolProvider]?.name ?? "the tool";
      toast.error(ERRORS[error] ?? `We couldn't connect ${tool}. Try again.`);
    }
    router.replace(pathname, { scroll: false });
  }, [params, router, pathname]);
}

export function IntegrationSettings() {
  useReturnNotice();
  const { data, isPending, isError } = useIntegrations();
  const admin = useIsAdmin();
  const connect = useConnect();
  const [openId, setOpenId] = useState<ToolProvider | null>(null);

  const byProvider = new Map((data?.integrations ?? []).map((i) => [i.provider, i]));
  const offered = (data?.available ?? []).filter((p) => TOOLS[p]);
  const connected = offered.filter((p) => byProvider.has(p));
  const available = offered.filter((p) => !byProvider.has(p));

  const rows = (items: ToolProvider[]) => (
    <AnimatePresence initial={false} mode="popLayout">
      {items.map((p) => {
        const t = TOOLS[p];
        const conn = byProvider.get(p);
        return (
          <motion.div key={p} layout variants={rise} initial="hidden" animate="show" exit="exit" transition={spring}>
            <div className="group -mx-2 flex min-h-[64px] items-center gap-3.5 rounded-[12px] px-2 py-2 transition-colors hover:bg-hover-soft">
              <button type="button" onClick={() => setOpenId(p)} className="flex min-w-0 flex-1 items-center gap-3.5 rounded-[10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
                <IntegrationMarkTile mark={t.mark} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-medium">{t.name}</span>
                  <span className="line-clamp-2 text-[12px] leading-snug text-faint sm:line-clamp-1">{conn?.account ? `Connected as ${conn.account}` : t.what}</span>
                </span>
              </button>
              {conn ? (
                <button type="button" onClick={() => setOpenId(p)} className="flex shrink-0 items-center gap-1.5 rounded-[7px] px-2 py-1 text-[12px] text-muted transition-colors hover:text-ink">
                  <Status connected />
                  <CaretRight size={12} className="text-faint" />
                </button>
              ) : admin ? (
                <Button variant="soft" size="sm" onClick={() => connect.mutate(p)} disabled={connect.isPending} className="shrink-0">
                  Connect
                </Button>
              ) : null}
            </div>
          </motion.div>
        );
      })}
    </AnimatePresence>
  );

  return (
    <SettingsPage
      title="Integrations"
      lead={admin ? "Connect the tools your team already uses. Once connected, anyone in the workspace can use them; guests can't." : "Tools your workspace has connected. Ask an admin to connect more."}
    >
      {isPending ? (
        <p className="text-muted">Loading…</p>
      ) : isError ? (
        <p className="text-muted">Couldn&apos;t load integrations. Try again in a moment.</p>
      ) : (
        <>
          {connected.length > 0 && (
            <Section title="Connected" hint={`${connected.length} ${connected.length === 1 ? "tool" : "tools"} connected to this workspace.`}>
              {rows(connected)}
            </Section>
          )}
          {available.length > 0 && (
            <Section title="Available" hint={admin ? "You'll sign in to the tool and choose what Squircle may do." : "Only admins can connect tools."}>
              {rows(available)}
            </Section>
          )}
          {offered.length === 0 && <p className="text-muted">No tools are set up on this Squircle server yet.</p>}
        </>
      )}

      <Section title="Coming later">
        {LATER.map((t) => (
          <div key={t.id} className="-mx-2 flex min-h-[64px] items-center gap-3.5 px-2 py-2">
            <IntegrationMarkTile mark={t.mark} muted />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate font-medium text-muted">{t.name}</span>
              <span className="line-clamp-2 text-[12px] leading-snug text-faint sm:line-clamp-1">{t.what}</span>
            </span>
          </div>
        ))}
      </Section>

      <IntegrationSheet provider={openId} conn={openId ? byProvider.get(openId) : undefined} admin={admin} onClose={() => setOpenId(null)} />
    </SettingsPage>
  );
}

function IntegrationSheet({ provider, conn, admin, onClose }: { provider: ToolProvider | null; conn?: ApiIntegration; admin: boolean; onClose: () => void }) {
  const t = provider ? TOOLS[provider] : null;
  const connect = useConnect();
  const disconnect = useDisconnect();
  const [confirm, setConfirm] = useState(false);
  const by = conn?.connectedBy.kind === "person" ? conn.connectedBy : null;

  return (
    <>
      <Sheet open={!!t} onOpenChange={(o) => !o && onClose()} title={t?.name ?? "Integration"} className="sm:w-[min(480px,100vw)]" header={<div className="flex shrink-0 justify-end px-3 pt-3"><CloseButton /></div>}>
        {t && provider && (
          <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-col gap-10 px-5 pb-10 pt-1 sm:px-8 sm:pt-2">
            <div className="flex flex-col gap-4">
              <IntegrationMarkTile mark={t.mark} size={52} />
              <div className="flex flex-col gap-1.5">
                <h2 className={type.detail}>{t.name}</h2>
                <Status connected={!!conn} />
              </div>
              <p className="text-pretty text-muted">{t.what}</p>
            </div>

            <section className="flex flex-col gap-2.5">
              <h3 className={type.section}>What it can access</h3>
              <ul className="flex flex-col gap-2">
                {t.access.map((a) => (
                  <li key={a} className="flex items-start gap-2.5">
                    <Check size={14} className="mt-[3px] shrink-0 text-success" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[12px] text-faint">Squircle only acts in {t.name} when someone in your workspace asks it to.</p>
            </section>

            <section className="flex flex-col gap-2.5">
              <h3 className={type.section}>Connected account</h3>
              {conn ? (
                <div className="flex items-center gap-3">
                  <PersonAvatar user={by ? { id: by.id, name: by.name, avatarVersion: by.avatarVersion } : { name: conn.account }} size={32} />
                  <span className="flex min-w-0 flex-col gap-px">
                    <span className="truncate font-medium">{conn.account || t.name}</span>
                    <span className="text-[12px] text-faint">
                      {by ? `Connected by ${by.name}` : "Connected"} · {format(parseISO(conn.connectedAt), "MMM d")}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="text-faint">{admin ? `Not connected yet. You'll sign in to ${t.name} to choose an account.` : "Not connected yet. Ask a workspace admin to connect it."}</p>
              )}
            </section>

            {admin && (
              <div className="flex flex-col gap-2 sm:flex-row">
                {conn ? (
                  <>
                    <Button variant="soft" onClick={() => connect.mutate(provider)} disabled={connect.isPending}>
                      Reconnect
                    </Button>
                    <Button variant="ghost" className={cn("justify-center sm:justify-start", DANGER_TEXT)} onClick={() => setConfirm(true)}>
                      Disconnect {t.name}
                    </Button>
                  </>
                ) : (
                  <Button variant="accent" size="lg" onClick={() => connect.mutate(provider)} disabled={connect.isPending}>
                    {connect.isPending ? "Opening…" : `Connect ${t.name}`}
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </Sheet>
      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title={`Disconnect ${t?.name ?? ""}?`}
        body="Nobody in the workspace can use it until it's connected again. Files and Docs already copied stay where they are."
        action="Disconnect"
        onConfirm={() => {
          if (!provider) return;
          disconnect.mutate(provider, { onSuccess: () => toast.success(`Disconnected ${t?.name}`) });
          onClose();
        }}
      />
    </>
  );
}
