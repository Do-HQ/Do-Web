"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "@/components/ui/icons";
import { PersonAvatar } from "@/components/ui/identity";
import { pop } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { FieldMessage } from "./fields";
import { isEmail } from "./validate";

/** Type or paste emails; Enter, comma or space turns each into a chip. */
export function EmailChips({ id, label, emails, onChange }: { id: string; label: string; emails: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const commit = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length) return true;
    const good = parts.filter(isEmail).map((p) => p.toLowerCase());
    const bad = parts.filter((p) => !isEmail(p));
    const next = Array.from(new Set([...emails, ...good]));
    if (next.length !== emails.length) onChange(next);
    if (bad.length) {
      setText(bad.join(" "));
      setError(`“${bad[0]}” isn't a full email address.`);
      return false;
    }
    setText("");
    setError(null);
    return true;
  };

  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1.5 text-[12px] font-medium text-ink-2">
        {label}
      </label>
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-lg bg-hover-soft p-1.5 transition-colors hover:bg-hover focus-within:bg-bg focus-within:outline-2 focus-within:outline-[color-mix(in_oklab,var(--accent)_55%,transparent)]",
          error && "bg-accent-soft/50",
        )}
      >
        <ul className="contents" aria-label="Invited emails">
          <AnimatePresence initial={false}>
            {emails.map((e) => (
              <motion.li
                key={e}
                layout
                variants={pop}
                initial="hidden"
                animate="show"
                exit="exit"
                className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-md bg-bg pl-1 pr-0.5 text-[13px] text-ink-2"
              >
                <PersonAvatar user={{ email: e }} size={18} />
                <span className="truncate">{e}</span>
                <button
                  type="button"
                  aria-label={`Remove ${e}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onChange(emails.filter((x) => x !== e));
                    inputRef.current?.focus();
                  }}
                  className="inline-flex size-6 items-center justify-center rounded-sm text-faint transition-colors hover:bg-hover hover:text-ink"
                >
                  <X size={12} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={emails.length ? "Add another" : "name@company.com"}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-msg`}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            if (/[\s,;]$/.test(v)) commit(v);
            else {
              setText(v);
              if (error) setError(null);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(text);
            } else if (e.key === "Backspace" && !text && emails.length) {
              onChange(emails.slice(0, -1));
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            commit(text + " " + e.clipboardData.getData("text"));
          }}
          onBlur={() => text && commit(text)}
          className="h-7 min-w-[140px] flex-1 bg-transparent px-1.5 text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
        />
      </div>
      <FieldMessage id={`${id}-msg`} error={error} hint="Press Enter after each email, or paste a list." />
    </div>
  );
}
