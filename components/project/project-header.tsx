"use client";

import { useChat } from "@/hooks/api/use-chat";
import { useArchiveProject, useSaveProjectColor } from "@/hooks/api/use-projects";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Archive, ChatCircle, Check, ClockCounterClockwise, Plus, ShareFat, SlidersHorizontal } from "@/components/ui/icons";
import { ShareModal } from "./share-modal";
import { ProjectConnectionsButton } from "./project-connections";
import { useProject, type ProjectUi } from "@/lib/project-store";
import { COLOR_OPTIONS, useProjectColor, useProjectColors } from "@/lib/project-colors";
import { springLayout } from "@/lib/motion";
import type { Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/ui/identity";
import { useProjectPeople } from "@/hooks/api/use-workspace";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function Segmented<T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-md bg-float-item p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn("relative h-[26px] flex-1 rounded-sm text-[12px] font-medium transition-colors", on ? "text-ink" : "text-muted")}
          >
            {on && <motion.span layoutId={id} transition={springLayout} className="absolute inset-0 rounded-sm bg-bg" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Twelve tuned colors plus any custom one. The choice re-themes this project everywhere it appears. */
function ColorPicker({ projectId }: { projectId: string }) {
  const current = useProjectColor(projectId);
  const setLocal = useProjectColors((s) => s.setColor);
  const save = useSaveProjectColor(projectId);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Recolor instantly everywhere; save once the choice settles (the custom picker fires while dragging).
  const setColor = (id: string, hex: string) => {
    setLocal(id, hex);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save.mutate(hex), 400);
  };
  const preset = COLOR_OPTIONS.find((c) => c.hex.toLowerCase() === current.toLowerCase());
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] text-muted">Color</span>
        <span className="text-[12px] text-ink-2">{preset?.name ?? "Custom"}</span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {COLOR_OPTIONS.map((c) => {
          const on = c === preset;
          return (
            <button
              key={c.key}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={on}
              onClick={() => setColor(projectId, c.hex)}
              className="relative flex aspect-square items-center justify-center rounded-[9px] transition-transform hover:scale-110 active:scale-95"
              style={{ background: c.hex }}
            >
              {on && (
                <motion.span layoutId="color-on" transition={springLayout} className="absolute -inset-[3px] rounded-[11px]" style={{ boxShadow: `0 0 0 1.5px ${c.hex}` }} />
              )}
              {on && <Check size={12} weight="bold" className="relative text-white" />}
            </button>
          );
        })}
        <label
          title="Custom color"
          className="relative flex aspect-square cursor-pointer items-center justify-center rounded-[9px] bg-float-item text-muted transition-transform hover:scale-110"
          style={preset ? undefined : { background: current, color: "white" }}
        >
          {!preset && <motion.span layoutId="color-on" transition={springLayout} className="absolute -inset-[3px] rounded-[11px]" style={{ boxShadow: `0 0 0 1.5px ${current}` }} />}
          {preset ? <Plus size={12} /> : <Check size={12} weight="bold" className="relative" />}
          <input type="color" value={current} onChange={(e) => setColor(projectId, e.target.value)} aria-label="Custom color" className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      <p className="text-[11px] leading-snug text-faint">Used for this project&apos;s buttons, chat, calendar items and its dot everywhere.</p>
    </div>
  );
}

function Customize({ project }: { project: Project }) {
  const projectId = project.id;
  const ui = useProject((s) => s.ui);
  const setUi = useProject((s) => s.setUi);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { archive, pending } = useArchiveProject();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label="Customize">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Customize" className="text-muted hover:text-ink max-sm:size-9">
            <SlidersHorizontal size={16} />
          </Button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className="flex w-[260px] flex-col gap-3.5 p-3.5">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] text-muted">Page width</span>
          <Segmented<ProjectUi["width"]>
            id="seg-width"
            value={ui.width}
            onChange={(width) => setUi({ width })}
            options={[
              { value: "narrow", label: "Narrow" },
              { value: "wide", label: "Wide" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] text-muted">Density</span>
          <Segmented<ProjectUi["density"]>
            id="seg-density"
            value={ui.density}
            onChange={(density) => setUi({ density })}
            options={[
              { value: "comfy", label: "Comfortable" },
              { value: "compact", label: "Compact" },
            ]}
          />
        </div>
        <ColorPicker projectId={projectId} />
        {!project.archived && (
          <div className="-mx-3.5 -mb-1.5 border-t border-rule px-1.5 pt-1.5">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                archive(project).then(() => {
                  setOpen(false);
                  router.push("/projects");
                })
              }
              className="flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
            >
              <Archive size={14} />
              Archive project
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function ProjectHeader({ project }: { project: Project }) {
  const members = useProjectPeople(project.id);
  const open = useProject((s) => s.ui.chatOpen);
  const panel = useProject((s) => s.ui.panel);
  const chatOpen = open && panel === "chat";
  const activityOpen = open && panel === "activity";
  const count = useChat(project.id).data?.length ?? 0;
  const setUi = useProject((s) => s.setUi);
  const [share, setShare] = useState(false);
  return (
    <header className="flex h-12 items-center gap-0.5 px-2 sm:gap-1.5 sm:pl-6 sm:pr-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap pl-2 text-muted sm:pl-0">
        <Link href="/projects" className="hidden rounded-sm transition-colors hover:text-ink sm:inline">
          Projects
        </Link>
        <span aria-hidden className="hidden sm:inline">
          /
        </span>
        <span className="truncate font-medium text-ink">{project.name}</span>
      </div>
      <button type="button" onClick={() => setShare(true)} aria-label="People on this project" className="mr-1.5 hidden items-center sm:flex">
        {/* The team sees every project; guests only the ones shared with them. */}
        {(members ?? []).slice(0, 3).map((m, i) => (
          <PersonAvatar key={m.id} user={m} size={24} className={i ? "-ml-1.5 ring-2 ring-bg" : "ring-2 ring-bg"} />
        ))}
      </button>
      <ProjectConnectionsButton projectId={project.id} projectName={project.name} />
      <Customize project={project} />
      <Tip label="Share">
        <Button variant="ghost" size="icon" onClick={() => setShare(true)} className="text-muted hover:text-ink max-sm:size-9" aria-label="Share">
          <ShareFat size={16} />
        </Button>
      </Tip>
      <Tip label="Activity">
        <Button
          variant={activityOpen ? "selected" : "ghost"}
          size="icon"
          aria-expanded={activityOpen}
          aria-label="Activity"
          onClick={() => setUi(activityOpen ? { chatOpen: false } : { chatOpen: true, panel: "activity" })}
          className="text-muted hover:text-ink max-sm:size-9"
        >
          <ClockCounterClockwise size={16} />
        </Button>
      </Tip>
      <Button
        variant={chatOpen ? "selected" : "ghost"}
        aria-expanded={chatOpen}
        aria-label="Chat"
        onClick={() => setUi(chatOpen ? { chatOpen: false } : { chatOpen: true, panel: "chat" })}
        className="max-sm:px-2"
      >
        <ChatCircle size={15} />
        <span className="max-sm:sr-only">Chat</span>
        <span className="tabular-nums text-[11px] text-muted">{count}</span>
      </Button>
      <ShareModal open={share} onOpenChange={setShare} projectId={project.id} projectName={project.name} />
    </header>
  );
}
