"use client";

import { useProjects } from "@/hooks/api/use-projects";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  CalendarBlank,
  CaretDown,
  Clock,
  MapPin,
  Repeat,
  Plus,
  UsersThree,
  VideoCamera,
  X,
} from "@/components/ui/icons";
import { AnimatePresence, motion } from "motion/react";
import { PeoplePicker } from "@/components/ui/people-picker";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { useProjectColors } from "@/lib/project-colors";
import {
  dayKey,
  timeLabel,
  toHHMM,
  toMinutes,
  useEvents,
  type CalEvent,
} from "@/lib/calendar-data";
import { cn } from "@/lib/utils";

export type EventDraft = Omit<CalEvent, "id"> & { id?: string };

const TIMES = Array.from({ length: 96 }, (_, i) => i * 15);

/** New or edit event. Mount with a fresh `key` per draft so the form resets. */
export function EventEditor({
  draft,
  onClose,
}: {
  draft: EventDraft | null;
  onClose: () => void;
}) {
  // Keep the last draft on screen while the modal animates out; a new draft gets a fresh form.
  const [kept, setKept] = useState<{ draft: EventDraft; n: number } | null>(
    null,
  );
  if (draft && draft !== kept?.draft) setKept({ draft, n: (kept?.n ?? 0) + 1 });
  const shown = draft ?? kept?.draft ?? null;
  return (
    <Modal
      open={!!draft}
      onOpenChange={(v) => !v && onClose()}
      title={shown?.id ? "Edit event" : "New event"}
      hideTitle
    >
      {shown && <Form key={kept?.n ?? 0} draft={shown} onClose={onClose} />}
    </Modal>
  );
}

function Form({ draft, onClose }: { draft: EventDraft; onClose: () => void }) {
  const projects = useProjects().projects;
  const [title, setTitle] = useState(draft.title);
  const [date, setDate] = useState(draft.date);
  const [start, setStart] = useState(toMinutes(draft.start));
  const [end, setEnd] = useState(toMinutes(draft.end));
  const [projectId, setProjectId] = useState<string | undefined>(
    draft.projectId,
  );
  const [location, setLocation] = useState(draft.location ?? "");
  const [guestList, setGuests] = useState<string[]>(draft.guests);
  const [weekly, setWeekly] = useState(draft.repeat === "weekly");
  const [dateOpen, setDateOpen] = useState(false);
  const colors = useProjectColors((s) => s.colors);

  const toggleGuest = (name: string) =>
    setGuests((g) => (g.includes(name) ? g.filter((x) => x !== name) : [...g, name]));
  const isLink = /^https?:\/\//.test(location.trim());
  const valid = title.trim().length > 0 && end > start;
  const project = projects.find((p) => p.id === projectId);

  const changeStart = (m: number) => {
    const dur = end - start;
    setStart(m);
    setEnd(Math.min(24 * 60 - 15, m + Math.max(15, dur)));
  };

  const save = () => {
    if (!valid) return;
    const data: Omit<CalEvent, "id"> = {
      title: title.trim(),
      date,
      start: toHHMM(start),
      end: toHHMM(end),
      projectId,
      location: location.trim() || undefined,
      guests: guestList,
      repeat: weekly ? "weekly" : undefined,
    };
    const store = useEvents.getState();
    if (draft.id) {
      store.updateEvent(draft.id, data);
      toast.success("Event updated");
    } else {
      store.addEvent(data);
      toast.success(`Added “${data.title}” on ${format(parseISO(date), "EEE, MMM d")}`);
    }
    onClose();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Event title"
        aria-label="Title"
        className="w-full bg-transparent text-[20px] font-semibold tracking-[-0.02em] text-ink outline-none placeholder:text-ghost"
      />

      <div className="flex flex-col gap-0.5">
        <Row icon={<CalendarBlank size={15} />} label="Date">
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <button type="button" className={field}>
                {format(parseISO(date), "EEEE, MMMM d")}
              </button>
            </PopoverTrigger>
            <PopoverContent>
              <Calendar
                value={parseISO(date)}
                onChange={(d) => {
                  setDate(dayKey(d));
                  setDateOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </Row>

        <Row icon={<Clock size={15} />} label="Time">
          <div className="flex min-w-0 items-center gap-1">
            <TimeSelect label="Starts" value={start} onChange={changeStart} />
            <span className="text-faint">–</span>
            <TimeSelect
              label="Ends"
              value={end}
              onChange={setEnd}
              min={start + 15}
            />
            <span
              className={cn(
                "pl-1.5 text-[12px] tabular-nums",
                end > start
                  ? "text-faint"
                  : "text-[#B42318] dark:text-[#F97066]",
              )}
            >
              {end > start ? duration(end - start) : "Ends before it starts"}
            </span>
          </div>
        </Row>

        <Row icon={<Repeat size={15} />} label="Repeat">
          <label className="flex h-8 cursor-pointer items-center gap-2.5 px-2 text-ink-2">
            <Switch
              checked={weekly}
              onCheckedChange={setWeekly}
              aria-label="Repeat weekly"
            />
            {weekly
              ? `Every ${format(parseISO(date), "EEEE")}`
              : "Does not repeat"}
          </label>
        </Row>

        <Row
          icon={
            <span
              className="size-2.5 rounded-[3px]"
              style={{
                background: projectId ? colors[projectId] : "var(--faint)",
              }}
            />
          }
          label="Project"
        >
          <Menu>
            <MenuTrigger asChild>
              <button type="button" className={cn(field, "gap-1.5")}>
                {project?.name ?? "No project"}
                <CaretDown size={11} className="text-faint" />
              </button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem
                checked={!projectId}
                onSelect={() => setProjectId(undefined)}
                icon={<span className="size-2 rounded-[3px] bg-faint" />}
              >
                No project
              </MenuItem>
              <MenuSeparator />
              {projects.map((p) => (
                <MenuItem
                  key={p.id}
                  checked={projectId === p.id}
                  onSelect={() => setProjectId(p.id)}
                  icon={
                    <span
                      className="size-2 rounded-[3px]"
                      style={{ background: colors[p.id] }}
                    />
                  }
                >
                  {p.name}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </Row>

        <Row
          icon={isLink ? <VideoCamera size={15} /> : <MapPin size={15} />}
          label="Where"
        >
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Add a place or a video link"
            aria-label="Location or link"
            className={cn(field, "w-full")}
          />
        </Row>

        <Row icon={<UsersThree size={15} />} label="Guests">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-0.5">
            <AnimatePresence initial={false}>
              {guestList.map((g) => (
                <motion.span
                  key={g}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full bg-hover-soft pl-1 pr-1 text-[12px] text-ink-2"
                >
                  {/agent$/i.test(g) ? <AgentMark size={14} className="ml-0.5" /> : <PersonAvatar user={{ name: g }} size={20} />}
                  {g}
                  <button
                    type="button"
                    aria-label={`Remove ${g}`}
                    onClick={() => toggleGuest(g)}
                    className="inline-flex size-5 items-center justify-center rounded-full text-faint transition-colors hover:bg-hover hover:text-ink"
                  >
                    <X size={11} />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
            <PeoplePicker multiple selected={guestList} placeholder="Add people or agents…" onPick={(c) => c.kind !== "unassign" && toggleGuest(c.name)}>
              <button type="button" className={cn(field, "gap-1.5 text-faint")}>
                <Plus size={13} />
                {guestList.length ? "Add" : "Add guests"}
              </button>
            </PeoplePicker>
          </div>
        </Row>
      </div>

      <div className="flex items-center justify-end gap-1.5 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="accent" type="submit" disabled={!valid}>
          {draft.id ? "Save" : "Add event"}
        </Button>
      </div>
    </form>
  );
}

const field =
  "inline-flex h-8 min-w-0 items-center rounded-[8px] px-2 text-left text-[13px] text-ink-2 outline-none transition-colors placeholder:text-ghost hover:bg-hover focus-visible:bg-hover";

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-1">
      <span
        aria-hidden
        title={label}
        className="inline-flex h-8 w-7 shrink-0 items-center justify-center text-faint"
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
    </div>
  );
}

function TimeSelect({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (m: number) => void;
  min?: number;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={cn(field, "cursor-pointer appearance-none tabular-nums")}
    >
      {TIMES.filter((t) => t >= min || t === value).map((t) => (
        <option key={t} value={t}>
          {timeLabel(t)}
        </option>
      ))}
    </select>
  );
}

function duration(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h}h${r ? ` ${r}m` : ""}` : `${r}m`;
}
