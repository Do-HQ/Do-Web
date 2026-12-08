"use client";

import { useMemo, useRef, useState } from "react";
import { Command } from "cmdk";
import { Check, MagnifyingGlass, UserMinus } from "@/components/ui/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { searchDirectory, useDirectory } from "@/lib/directory";
import type { Person } from "@/lib/people";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";

export type PickChoice =
  | { kind: "agent"; name: string }
  | { kind: "person"; name: string; person?: Person }
  | { kind: "unassign" };

type CommandProps = {
  /** Names that show a check. */
  selected?: string[];
  onPick: (c: PickChoice) => void;
  agents?: boolean;
  unassign?: boolean;
  placeholder?: string;
  /** People to leave out of the results (by id). */
  exclude?: string[];
  className?: string;
  autoFocus?: boolean;
  /** Empty the search after each pick, for adding several in a row. */
  clearOnPick?: boolean;
};

/**
 * Searchable list of the workspace's agents and members. You come first,
 * marked "you". Searches instead of listing everyone, so it stays fast.
 */
export function PeopleCommand({
  selected = [],
  agents = true,
  unassign = false,
  placeholder = "Search people and agents…",
  exclude = [],
  className,
  autoFocus = true,
  clearOnPick = false,
  onPick: pickOne,
}: CommandProps) {
  const [q, setQ] = useState("");
  const onPick = (c: PickChoice) => {
    pickOne(c);
    if (clearOnPick) setQ("");
  };
  const dir = useDirectory();
  const allAgents = dir.agents;
  const query = q.trim().toLowerCase();

  const agentList = useMemo(
    () =>
      agents
        ? allAgents.filter(
            (a) =>
              !query ||
              a.name.toLowerCase().includes(query) ||
              a.job.toLowerCase().includes(query),
          )
        : [],
    [agents, allAgents, query],
  );
  const people = useMemo(() => {
    const found = searchDirectory(dir.people, query, 40).filter((p) => !exclude.includes(p.id));
    // You first.
    return found.sort((a, b) => (a.id === dir.meId ? -1 : b.id === dir.meId ? 1 : 0));
  }, [dir.people, dir.meId, query, exclude]);

  const item =
    "flex h-8 cursor-default items-center gap-2 rounded-lg px-2 text-[13px] text-ink outline-none data-[selected=true]:bg-float-item";
  const heading =
    "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:text-faint";

  return (
    <Command
      shouldFilter={false}
      loop
      className={cn("flex w-full flex-col", className)}
    >
      <div className="flex items-center gap-2 px-2 pb-1.5 pt-0.5">
        <MagnifyingGlass size={14} className="shrink-0 text-faint" />
        <Command.Input
          autoFocus={autoFocus}
          value={q}
          onValueChange={setQ}
          placeholder={placeholder}
          className="h-8 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ghost"
        />
      </div>
      <Command.List className="max-h-75 overflow-y-auto overscroll-contain">
        {dir.ready ? (
          <Command.Empty className="px-2 py-4 text-[13px] text-faint">
            No one in this workspace matches “{q}”. Invite them from Settings → Members.
          </Command.Empty>
        ) : (
          <SkeletonRows count={4} lead="avatar" label="Loading people" className="px-2" />
        )}
        {agentList.length > 0 && (
          <Command.Group heading="Agents" className={heading}>
            {agentList.map((a) => {
              const name = a.name;
              return (
                <Command.Item
                  key={a.id}
                  value={`agent-${a.id}`}
                  onSelect={() => onPick({ kind: "agent", name })}
                  className={item}
                >
                  <AgentMark size={14} muted={a.paused} agent={a} />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  {a.paused && (
                    <span className="text-[11px] text-faint">paused</span>
                  )}
                  {selected.includes(name) && (
                    <Check size={13} className="text-accent-ink" />
                  )}
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
        {people.length > 0 && (
          <Command.Group heading="People" className={heading}>
            {people.map((p) => {
              const on =
                selected.includes(p.name) ||
                selected.includes(p.name.split(" ")[0]!);
              return (
                <Command.Item
                  key={p.id}
                  value={`person-${p.id}`}
                  onSelect={() =>
                    onPick({ kind: "person", name: p.name, person: p })
                  }
                  className={item}
                >
                  <PersonAvatar user={p} size={18} />
                  <span className="min-w-0 flex-1 truncate">
                    {p.name}
                    {p.id === dir.meId && <span className="text-faint"> · you</span>}
                    {p.title && (
                      <span className="ml-1.5 text-[12px] text-faint">
                        {p.title}
                      </span>
                    )}
                  </span>
                  {on && <Check size={13} className="text-accent-ink" />}
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
        {unassign && !query && (
          <Command.Item
            value="unassign"
            onSelect={() => onPick({ kind: "unassign" })}
            className={cn(item, "mt-1 text-muted")}
          >
            <UserMinus size={14} />
            Unassign
          </Command.Item>
        )}
      </Command.List>
      {!query && (
        <p className="px-2 pb-1 pt-1.5 text-[11px] text-ghost">
          Type to search everyone in the workspace
        </p>
      )}
    </Command>
  );
}

/** A trigger plus the searchable picker in a popover. Closes after a pick unless `multiple`. */
export function PeoplePicker({
  children,
  multiple = false,
  align = "start",
  ...props
}: CommandProps & {
  children: React.ReactNode;
  multiple?: boolean;
  align?: "start" | "center" | "end";
}) {
  const [open, setOpen] = useState(false);
  // Inside a dialog, the dialog blocks scrolling everywhere but itself, so the
  // list is rendered inside the dialog it was opened from.
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v)
          setContainer(trigger.current?.closest<HTMLElement>("[role=dialog]") ?? null);
      }}
    >
      <PopoverTrigger asChild ref={trigger}>
        {children}
      </PopoverTrigger>
      <PopoverContent
        container={container}
        align={align}
        className="w-[280px] "
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {open && (
          <PeopleCommand
            {...props}
            onPick={(c) => {
              props.onPick(c);
              if (!multiple) setOpen(false);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
