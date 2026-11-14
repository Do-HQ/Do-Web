"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-10 w-full rounded-lg bg-hover-soft px-3 text-[16px] text-ink outline-none transition-colors duration-150 placeholder:text-ghost hover:bg-hover focus:bg-bg focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color-mix(in_oklab,var(--accent)_55%,transparent)] aria-[invalid=true]:bg-accent-soft/50 sm:text-[13px]";

/** Inline error under a field. Animates in and out. */
export function FieldMessage({ id, error, hint }: { id: string; error?: string | null; hint?: React.ReactNode }) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {error ? (
        <motion.p
          key="error"
          id={id}
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={springSoft}
          className="overflow-hidden text-[12px] text-accent-ink"
        >
          <span className="block pt-1.5">{error}</span>
        </motion.p>
      ) : hint ? (
        <motion.div key="hint" id={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-1.5 text-[12px] text-faint">
          {hint}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id: string;
  label: string;
  error?: string | null;
  hint?: React.ReactNode;
  /** Right side of the label row, e.g. "Forgot password?" */
  aside?: React.ReactNode;
};

export const TextField = React.forwardRef<HTMLInputElement, FieldProps>(function TextField(
  { id, label, error, hint, aside, className, ...props },
  ref,
) {
  const msgId = `${id}-msg`;
  return (
    <div className="flex flex-col">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[12px] font-medium text-ink-2">
          {label}
        </label>
        {aside}
      </div>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? msgId : undefined}
        className={cn(inputClass, className)}
        {...props}
      />
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  );
});
