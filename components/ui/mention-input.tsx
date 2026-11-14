"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { AnimatePresence, motion } from "motion/react";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { searchDirectory, useDirectory } from "@/lib/directory";
import { cn } from "@/lib/utils";

type Option = { kind: "agent" | "person"; name: string; hint?: string; paused?: boolean; id?: string; avatarVersion?: string };

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  className?: string;
  /** Where the suggestion list opens. Inputs at the bottom of a panel open upward. */
  placement?: "top" | "bottom";
  maxRows?: number;
  autoFocus?: boolean;
  "aria-label"?: string;
};

export type MentionInputHandle = { focus: () => void; insertAt: () => void };

/**
 * A text box with @ mentions for people and agents. Enter sends, Shift+Enter
 * adds a line; while the suggestion list is open, arrows move and Enter/Tab pick.
 */
export const MentionInput = forwardRef<MentionInputHandle, Props>(function MentionInput(
  { value, onChange, onSubmit, placeholder, className, placement = "top", maxRows = 6, autoFocus, ...rest },
  ref,
) {
  const el = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const dir = useDirectory();
  const agents = dir.agents;

  useImperativeHandle(ref, () => ({
    focus: () => el.current?.focus(),
    insertAt: () => {
      const t = el.current;
      if (!t) return;
      const pos = t.selectionStart ?? value.length;
      const before = value.slice(0, pos);
      const pad = before && !/\s$/.test(before) ? " @" : "@";
      onChange(before + pad + value.slice(pos));
      setQuery("");
      requestAnimationFrame(() => {
        t.focus();
        const at = pos + pad.length;
        t.setSelectionRange(at, at);
      });
    },
  }));

  const options = useMemo<Option[]>(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    const a: Option[] = agents
      .filter((x) => !q || x.name.toLowerCase().startsWith(q) || `${x.name} agent`.toLowerCase().includes(q))
      .map((x) => ({ kind: "agent", name: `${x.name} agent`, hint: x.paused ? "paused" : "agent", paused: x.paused }));
    const p: Option[] = searchDirectory(dir.people, q, 6)
      .filter((x) => x.id !== dir.meId)
      .map((x) => ({ kind: "person", name: x.name, hint: x.title || x.email, id: x.id, avatarVersion: x.avatarVersion }));
    return [...a.slice(0, 4), ...p].slice(0, 8);
  }, [query, agents, dir.people, dir.meId]);

  const detect = (text: string, caret: number) => {
    const m = /(^|\s)@([\w-]*)$/.exec(text.slice(0, caret));
    setQuery(m ? m[2]! : null);
    setActive(0);
  };

  const pick = (o: Option) => {
    const t = el.current;
    const caret = t?.selectionStart ?? value.length;
    const before = value.slice(0, caret).replace(/@([\w-]*)$/, `@${o.name} `);
    const next = before + value.slice(caret).replace(/^\S*/, "");
    onChange(next);
    setQuery(null);
    requestAnimationFrame(() => {
      t?.focus();
      t?.setSelectionRange(before.length, before.length);
    });
  };

  const open = query !== null && options.length > 0;

  return (
    <div className="relative min-w-0 flex-1">
      <TextareaAutosize
        ref={el}
        value={value}
        autoFocus={autoFocus}
        minRows={1}
        maxRows={maxRows}
        aria-label={rest["aria-label"]}
        aria-autocomplete="list"
        aria-expanded={open}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          detect(e.target.value, e.target.selectionStart);
        }}
        onSelect={(e) => detect(e.currentTarget.value, e.currentTarget.selectionStart)}
        onBlur={() => setTimeout(() => setQuery(null), 120)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (open) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              pick(options[active]!);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setQuery(null);
              return;
            }
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSubmit();
            setQuery(null);
          }
        }}
        className={cn("block w-full resize-none bg-transparent text-[13px] leading-[20px] text-ink outline-none placeholder:text-ghost", className)}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: placement === "top" ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            className={cn(
              "float-surface absolute left-0 z-[65] flex w-[260px] flex-col rounded-xl bg-float p-1.5",
              placement === "top" ? "bottom-[calc(100%+8px)] origin-bottom-left" : "top-[calc(100%+8px)] origin-top-left",
            )}
          >
            {options.map((o, i) => (
              <button
                key={o.name}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={cn("flex h-8 items-center gap-2 rounded-lg px-2 text-left text-[13px]", i === active && "bg-float-item")}
              >
                {o.kind === "agent" ? <AgentMark size={14} muted={o.paused} agent={o} /> : <PersonAvatar user={o} size={18} />}
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                {o.hint && <span className="max-w-[90px] truncate text-[11px] text-faint">{o.hint}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
