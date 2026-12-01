"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, Eye, EyeSlash } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Copies text and briefly says so. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* blocked clipboard: still say so */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };
  return { copied, copy };
}

export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={String(copied)}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.8 }}
        className="inline-flex"
      >
        {copied ? (
          <Check size={14} weight="bold" className="text-success-ink" />
        ) : (
          <Copy size={14} />
        )}
      </motion.span>
    </AnimatePresence>
  );
}

/** A value to copy: a key, an address, a secret (hidden until shown). */
export function CopyField({
  label,
  value,
  secret,
  hint,
  className,
}: {
  label?: string;
  value: string;
  secret?: boolean;
  hint?: React.ReactNode;
  className?: string;
}) {
  const [shown, setShown] = useState(!secret);
  const { copied, copy } = useCopy();
  const name = label ?? "value";
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      {label && <span className="text-sm font-medium text-faint">{label}</span>}
      <div className="flex min-w-0 items-center gap-1 rounded-[9px] bg-hover-soft py-1 pl-3 pr-1">
        <code className="min-w-0 flex-1 truncate font-sans text-sm font-medium text-ink-2">
          {shown ? value : value.slice(0, 10) + "•".repeat(18)}
        </code>
        {secret && (
          <Button
            variant="quiet"
            size="icon-sm"
            className="size-7"
            aria-label={shown ? `Hide ${name}` : `Show ${name}`}
            onClick={() => setShown((v) => !v)}
          >
            {shown ? <EyeSlash size={14} /> : <Eye size={14} />}
          </Button>
        )}
        <Button
          variant="quiet"
          size="icon-sm"
          className="size-7"
          aria-label={`Copy ${name}`}
          onClick={() => copy(value)}
        >
          <CopyIcon copied={copied} />
        </Button>
      </div>
      {hint && <span className="text-[12px] text-faint">{hint}</span>}
    </div>
  );
}

/** Code with a copy button, and an optional label above it. */
export function CodeBlock({
  code,
  label,
  maxHeight,
}: {
  code: string;
  label?: string;
  maxHeight?: number;
}) {
  const { copied, copy } = useCopy();
  return (
    <div className="relative overflow-hidden rounded-[12px] bg-hover-soft">
      {label && (
        <div className="flex h-9 items-center justify-between pl-3.5 pr-1.5">
          <span className="text-[12px] font-medium text-faint">{label}</span>
          <Button
            variant="quiet"
            size="icon-sm"
            aria-label="Copy"
            className="size-7"
            onClick={() => copy(code)}
          >
            <CopyIcon copied={copied} />
          </Button>
        </div>
      )}
      <pre
        className={cn(
          "overflow-auto px-3.5 font-mono text-[12px] leading-[1.65] text-ink-2",
          label ? "pb-3" : "py-3 pr-10",
        )}
        style={maxHeight ? { maxHeight } : undefined}
      >
        {code}
      </pre>
      {!label && (
        <Button
          variant="quiet"
          size="icon-sm"
          aria-label="Copy"
          className="absolute right-1.5 top-1.5 size-7"
          onClick={() => copy(code)}
        >
          <CopyIcon copied={copied} />
        </Button>
      )}
    </div>
  );
}

/** Inline code, for field names in instructions. */
export function C({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-[5px] bg-hover-soft px-1 py-px font-mono text-[12px] text-ink-2">
      {children}
    </code>
  );
}
