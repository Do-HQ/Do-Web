"use client";

import { useProjects } from "@/hooks/api/use-projects";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import { Clock, MapPin, PencilSimple, Repeat, Trash, UsersThree, VideoCamera, X } from "@/components/ui/icons";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Button } from "@/components/ui/button";
import { runCadence, useEvents, type EventItem, type RunItem } from "@/lib/calendar-data";
import { cn } from "@/lib/utils";

const iconBtn = "inline-flex size-7 items-center justify-center rounded-[7px] text-muted transition-colors hover:bg-float-item hover:text-ink";

function dur(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}h${r ? ` ${r}m` : ""}` : `${r}m`;
}

/** Details for a meeting or an agent run. Shown in a popover on desktop and a sheet on phones. */
export function EventDetails({ item, onEdit, onClose, inSheet }: { item: EventItem | RunItem; onEdit: (i: EventItem) => void; onClose: () => void; inSheet?: boolean }) {
  const project = useProjects().projects.find((p) => p.id === item.projectId);

  const remove = (i: EventItem) => {
    const removed = useEvents.getState().removeEvent(i.event.id);
    onClose();
    if (removed)
      toast.success(`Deleted “${removed.title}”${removed.repeat ? " and its repeats" : ""}`, {
        action: { label: "Undo", onClick: () => useEvents.getState().restoreEvent(removed) },
      });
  };

  return (
    <div className={cn("flex flex-col gap-3", inSheet ? "pb-2" : "p-3")}>
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="mt-1 h-5 w-1 shrink-0 rounded-full" style={{ background: item.color, opacity: item.kind === "run" ? 0.5 : 1 }} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink">{item.title}</p>
          <p className="mt-0.5 text-[12px] text-muted">
            {format(item.date, "EEEE, MMMM d")} · <span className="tabular-nums">{item.time} – {item.end}</span>
          </p>
        </div>
        {!inSheet && (
          <span className="-mr-1 -mt-0.5 flex shrink-0">
            {item.kind === "event" && !item.event.external && (
              <>
                <button type="button" aria-label="Edit event" onClick={() => onEdit(item)} className={iconBtn}>
                  <PencilSimple size={14} />
                </button>
                <button type="button" aria-label="Delete event" onClick={() => remove(item)} className={cn(iconBtn, "hover:text-[#B42318] dark:hover:text-[#F97066]")}>
                  <Trash size={14} />
                </button>
              </>
            )}
            <button type="button" aria-label="Close" onClick={onClose} className={iconBtn}>
              <X size={14} />
            </button>
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 text-[13px]">
        <Line icon={<Clock size={14} />}>
          <span className="tabular-nums">{dur(item.endMin - item.startMin)}</span>
          {item.kind === "event" && item.event.repeat && (
            <span className="inline-flex items-center gap-1 text-faint">
              · <Repeat size={12} /> every {format(item.date, "EEEE")}
            </span>
          )}
        </Line>

        {item.kind === "run" && (
          <>
            <Line icon={<AgentMark size={14} />}>
              <span className="text-ink">{item.agent}</span>
            </Line>
            <Line icon={<Repeat size={14} />}>
              <span className="text-ink-2">{runCadence(item.run)}</span>
            </Line>
          </>
        )}

        {item.kind === "event" && item.event.location && (
          <Line icon={/^https?:\/\//.test(item.event.location) ? <VideoCamera size={14} /> : <MapPin size={14} />}>
            {/^https?:\/\//.test(item.event.location) ? (
              <a href={item.event.location} target="_blank" rel="noreferrer" className="truncate text-accent-ink underline-offset-2 hover:underline">
                Join video call
              </a>
            ) : (
              <span className="truncate text-ink-2">{item.event.location}</span>
            )}
          </Line>
        )}

        {item.kind === "event" && item.event.external ? (
          <Line icon={<span className="size-2.5 rounded-[3px]" style={{ background: item.color }} />}>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2">
              <span className="text-ink-2">Your {item.event.external.source === "outlook" ? "Outlook" : "Google"} calendar · only you see it</span>
              {item.event.external.link && (
                <a href={item.event.external.link} target="_blank" rel="noreferrer" className="text-accent-ink underline-offset-2 hover:underline">
                  Open in {item.event.external.source === "outlook" ? "Outlook" : "Google Calendar"}
                </a>
              )}
            </span>
          </Line>
        ) : (
          <Line icon={<span className="size-2.5 rounded-[3px]" style={{ background: item.color }} />}>
            {project ? (
              <Link href={`/p/${project.id}`} className="truncate text-ink-2 underline-offset-2 hover:text-ink hover:underline">
                {project.name}
              </Link>
            ) : (
              <span className="text-faint">No project</span>
            )}
          </Line>
        )}

        {item.kind === "event" && item.event.guests.length > 0 && (
          <Line icon={<UsersThree size={14} />} top>
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="text-faint">
                {item.event.guests.length} {item.event.guests.length === 1 ? "guest" : "guests"}
              </span>
              {item.event.guests.map((g) => (
                <span key={g} className="flex items-center gap-2 text-ink-2">
                  {/agent$/i.test(g) ? <AgentMark size={16} className="mx-0.5" /> : <PersonAvatar user={{ name: g }} size={20} />}
                  <span className="truncate">{g}</span>
                </span>
              ))}
            </span>
          </Line>
        )}
      </div>

      {item.kind === "run" ? (
        <div className="flex items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-faint">The agent runs this on its own schedule.</p>
          <Button asChild variant="ghost" size="sm">
            <Link href="/agents">Open Agents</Link>
          </Button>
        </div>
      ) : (
        inSheet && (
          <div className="flex justify-end gap-1.5 pt-1">
            <Button variant="ghost" onClick={() => remove(item)} className="mr-auto text-[#B42318] dark:text-[#F97066]">
              <Trash size={14} />
              Delete
            </Button>
            <Button variant="accent" onClick={() => onEdit(item)}>
              <PencilSimple size={14} />
              Edit
            </Button>
          </div>
        )
      )}
    </div>
  );
}

function Line({ icon, children, top }: { icon: React.ReactNode; children: React.ReactNode; top?: boolean }) {
  return (
    <div className={cn("flex min-w-0 gap-2.5", top ? "items-start" : "items-center")}>
      <span aria-hidden className={cn("inline-flex w-5 shrink-0 justify-center text-faint", top && "pt-0.5")}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">{children}</span>
    </div>
  );
}
