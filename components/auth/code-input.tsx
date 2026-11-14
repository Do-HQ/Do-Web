"use client";

import * as React from "react";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

const LEN = 6;

/**
 * Six single-digit boxes. Typing advances, Backspace goes back,
 * arrows move, and pasting (or SMS autofill) spreads digits across.
 */
export function CodeInput({
  value,
  onChange,
  invalid,
  disabled,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: LEN }, (_, i) => value[i] ?? "");

  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(LEN - 1, i))];
    el?.focus();
    el?.select();
  };

  const fill = (from: number, incoming: string) => {
    const clean = incoming.replace(/\D/g, "");
    if (!clean) return;
    const next = digits.slice();
    for (let k = 0; k < clean.length && from + k < LEN; k++) next[from + k] = clean[k]!;
    const joined = next.join("").slice(0, LEN);
    onChange(joined);
    focus(Math.min(from + clean.length, LEN - 1));
  };

  const onKeyDown = (i: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = digits.slice();
      if (next[i]) {
        next[i] = "";
      } else if (i > 0) {
        next[i - 1] = "";
        focus(i - 1);
      }
      onChange(next.join(""));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    }
  };

  return (
    <div role="group" aria-label="Verification code" className="flex items-center gap-1.5 sm:gap-2">
      {digits.map((d, i) => (
        <React.Fragment key={i}>
        {/* Two groups of three, like the code in the email: easier to read and type. */}
        {i === 3 && <span aria-hidden className="mx-0.5 h-[2px] w-3 shrink-0 rounded-full bg-disabled sm:mx-1" />}
        <motion.input
          ref={(el) => {
            refs.current[i] = el;
          }}
          aria-label={`Digit ${i + 1} of ${LEN}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? LEN : 1}
          disabled={disabled}
          value={d}
          autoFocus={i === 0}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const v = e.target.value;
            if (v.length > 1) fill(i, v);
            else if (/\d/.test(v)) fill(i, v);
            else if (v === "") {
              const next = digits.slice();
              next[i] = "";
              onChange(next.join(""));
            }
          }}
          onKeyDown={onKeyDown(i)}
          onPaste={(e) => {
            e.preventDefault();
            fill(i, e.clipboardData.getData("text"));
          }}
          animate={d ? { scale: [1, 1.06, 1] } : { scale: 1 }}
          // Springs only animate between two values; the little pop has three.
          transition={d ? { duration: 0.22, ease: "easeOut" } : spring}
          className={cn(
            "h-12 w-full min-w-0 rounded-lg bg-hover-soft text-center text-[20px] font-semibold tabular-nums text-ink outline-none transition-colors hover:bg-hover focus:bg-bg focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color-mix(in_oklab,var(--accent)_55%,transparent)] disabled:opacity-60",
            invalid && "bg-accent-soft/50",
          )}
        />
        </React.Fragment>
      ))}
    </div>
  );
}
