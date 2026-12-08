"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CaretRight, Plugs } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { CloseButton, Modal } from "@/components/ui/dialog";
import { Tip } from "@/components/ui/tooltip";
import type { Brand } from "@/components/integrations/brand-logos";
import { MarkTile } from "@/components/settings/integrations";
import { useGitHubRepos, useProjectRepo } from "@/hooks/api/use-code";
import { useIsAdmin } from "@/hooks/api/use-workspace";
import { cn } from "@/lib/utils";
import { RepoPanel } from "./project-repo";
import { Empty } from "@/components/ui/empty";

/**
 * The tools a project works with, each set up for this project only: a GitHub
 * repository for its code tasks today, more to come. Several can be connected
 * at once; the header button shows which.
 */

type ToolId = "github" | "slack" | "drive" | "notion";

type Connection = {
  id: ToolId;
  name: string;
  brand: Brand;
  /** What connecting it does for this project. */
  what: string;
  /** Whether it can be connected here yet. */
  live: boolean;
  /** What it's connected to, when it is. */
  detail?: string;
};

export function ProjectConnectionsButton({ projectId, projectName }: { projectId: string; projectName: string }) {
  const admin = useIsAdmin();
  const repo = useProjectRepo(projectId).data;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<ToolId | null>(null);
  // Start loading repositories as soon as the popup opens, so the picker is ready when GitHub is chosen.
  useGitHubRepos(open && admin && !!repo?.installed);

  const tools: Connection[] = [
    {
      id: "github",
      name: "GitHub",
      brand: "github",
      what: "Code tasks get their own branch and pull request in a repository.",
      live: !!repo?.available,
      detail: repo?.repo?.repo,
    },
    { id: "slack", name: "Slack", brand: "slack", what: "Post this project's updates and finished work to a channel.", live: false },
    { id: "drive", name: "Google Drive", brand: "googleDrive", what: "Keep this project's files in a Drive folder.", live: false },
    { id: "notion", name: "Notion", brand: "notion", what: "Bring a Notion page or database into the project.", live: false },
  ];
  const connected = tools.filter((t) => t.detail);
  const available = tools.filter((t) => !t.detail);

  // People who can't change connections only see the button when there's something to look at.
  if (!admin && connected.length === 0) return null;

  const current = tools.find((t) => t.id === view);

  return (
    <>
      <Tip label={connected.length ? `Connections · ${connected.map((t) => t.detail).join(", ")}` : "Connect a tool"}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setView(null);
            setOpen(true);
          }}
          aria-label={connected.length ? `Connections: ${connected.map((t) => `${t.name} ${t.detail}`).join(", ")}` : "Connect a tool to this project"}
          className={cn("text-muted hover:text-ink max-sm:size-9", connected.length > 1 && "w-auto px-1.5")}
        >
          {connected.length ? (
            <span className="flex items-center">
              {connected.slice(0, 3).map((t, i) => (
                <span key={t.id} className={cn("rounded-[5px] ring-2 ring-bg", i && "-ml-1.5")}>
                  <MarkTile mark={{ brand: t.brand }} size={18} />
                </span>
              ))}
            </span>
          ) : (
            <Plugs size={16} />
          )}
        </Button>
      </Tip>

      <Modal open={open} onOpenChange={setOpen} title={current ? current.name : "Connections"} hideTitle className="sm:w-[min(540px,calc(100vw-32px))]">
        <AnimatePresence mode="wait" initial={false}>
          {current?.id === "github" && repo ? (
            <motion.div key="github" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.16 }}>
              <Header
                title="GitHub"
                brand="github"
                sub={`Code tasks in ${projectName} get their own branch and pull request here, and the team watches the changes on the task.`}
                onBack={() => setView(null)}
              />
              <RepoPanel projectId={projectId} state={repo} admin={admin} onDone={() => setView(null)} />
            </motion.div>
          ) : (
            <motion.div key="list" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.16 }}>
              <Header title="Connections" sub={`Tools ${projectName} works with. Each is set up for this project only, and you can connect several.`} />
              <div className="flex flex-col gap-4">
                {connected.length > 0 && (
                  <Group label="Connected">
                    {connected.map((t) => (
                      <Row key={t.id} tool={t} onOpen={() => setView(t.id)} />
                    ))}
                  </Group>
                )}
                {connected.length === 0 && !(admin && available.length > 0) && (
                  <Empty icon={Plugs} title="No tools connected">
                    {admin ? "No tools are set up on this Squircle server yet." : "An admin can connect tools like GitHub for this project."}
                  </Empty>
                )}
                {admin && available.length > 0 && (
                  <Group label={connected.length ? "Add another" : "Connect a tool"}>
                    {available.map((t) => (
                      <Row key={t.id} tool={t} onOpen={t.live ? () => setView(t.id) : undefined} />
                    ))}
                  </Group>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>
    </>
  );
}

/** Matches the Modal's own header (title, description, close), with an optional back button. */
function Header({ title, sub, brand, onBack }: { title: string; sub: string; brand?: Brand; onBack?: () => void }) {
  return (
    <div className="mb-4 flex items-start gap-2">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to connections"
          className="-ml-1.5 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <ArrowLeft size={16} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em]">
          {brand && <MarkTile mark={{ brand }} size={20} />}
          {title}
        </h2>
        <p className="mt-1 text-muted">{sub}</p>
      </div>
      <CloseButton className="-mr-1.5 -mt-1" />
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col">
      <h3 className="mb-1 text-[12px] font-normal text-faint">{label}</h3>
      <div className="-mx-2 flex flex-col">{children}</div>
    </section>
  );
}

function Row({ tool, onOpen }: { tool: Connection; onOpen?: () => void }) {
  const on = !!tool.detail;
  const body = (
    <>
      <MarkTile mark={{ brand: tool.brand }} size={28} muted={!tool.live && !on} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate font-medium", tool.live || on ? "text-ink" : "text-ink-2")}>{tool.name}</span>
        {on ? (
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink-2">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[#12B76A]" />
            <span className="truncate">{tool.detail}</span>
          </span>
        ) : (
          <span className="truncate text-[12px] text-faint">{tool.what}</span>
        )}
      </span>
      {onOpen ? (
        on ? (
          <CaretRight size={14} className="shrink-0 text-faint" />
        ) : (
          <span className="shrink-0 rounded-md bg-hover px-2.5 py-1 text-[12px] font-medium text-ink-2 transition-colors group-hover:bg-selected">Connect</span>
        )
      ) : (
        !on && <span className="shrink-0 text-[12px] text-faint">Soon</span>
      )}
    </>
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} className="group flex min-h-12 items-center gap-3 rounded-[10px] px-2 text-left transition-colors hover:bg-hover-soft">
      {body}
    </button>
  ) : (
    <div className="flex min-h-12 items-center gap-3 px-2">{body}</div>
  );
}
