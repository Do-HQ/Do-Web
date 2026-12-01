"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { CaretDown } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { rise, stagger } from "@/lib/motion";
import { type } from "@/components/ui/page";
import { cn } from "@/lib/utils";

/*
  Settings building blocks. Same canvas rules as the rest of the app:
  no cards or borders. A page is a header, then sections separated by
  space; each row is a label on the left and its control on the right,
  stacking on phones. Changes save as you make them (a toast confirms
  text edits).
*/

/** Width every text field and wide control shares, so rows line up. */
export const CONTROL_W = "w-full @[520px]:w-[280px]";
export const DANGER_TEXT = "text-[#B42318] dark:text-[#F97066]";

export function SettingsPage({
  title,
  lead,
  actions,
  children,
}: {
  title: string;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      variants={stagger(0.05)}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-12"
    >
      <motion.header
        variants={rise}
        className="flex flex-col gap-4 @[520px]:flex-row @[520px]:items-end @[520px]:justify-between"
      >
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className={type.title}>{title}</h1>
          {lead && (
            <p className="max-w-[560px] text-pretty text-[15px] leading-relaxed text-muted">
              {lead}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        )}
      </motion.header>
      {children}
    </motion.div>
  );
}

export function Section({
  title,
  hint,
  action,
  children,
  className,
}: {
  title?: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.section variants={rise} className={cn("flex flex-col", className)}>
      {(title || action) && (
        <div className="mb-2 flex items-end gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {title && <h2 className={type.section}>{title}</h2>}
            {hint && <p className="text-pretty text-muted">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="flex flex-col">{children}</div>
    </motion.section>
  );
}

/**
 * Label left, control right. Field rows stack on phones so inputs get the
 * full width; `inline` rows (switches, small buttons) never stack.
 */
export function Row({
  label,
  hint,
  children,
  htmlFor,
  inline = false,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  htmlFor?: string;
  inline?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-14 gap-x-8 gap-y-2.5 py-2.5",
        // Side by side once the settings column has room (its own width, see SettingsShell).
        inline ? "items-center" : "flex-col @[520px]:flex-row @[520px]:items-center",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="font-medium text-ink">
            {label}
          </label>
        ) : (
          <span className="font-medium text-ink">{label}</span>
        )}
        {hint && (
          <span className="text-pretty text-[12px] leading-snug text-faint [overflow-wrap:anywhere]">
            {hint}
          </span>
        )}
      </div>
      <div
        className={cn(
          "flex shrink-0 items-center gap-2",
          !inline && "@[520px]:justify-end",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Row label={label} hint={hint} inline>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} disabled={disabled} />
    </Row>
  );
}

/** Text field that saves on blur or Enter. */
export function TextField({
  id,
  value,
  onSave,
  placeholder,
  type: inputType = "text",
  prefix,
  className,
  readOnly,
  inputMode,
}: {
  id: string;
  value: string;
  onSave?: (v: string) => void;
  placeholder?: string;
  type?: string;
  prefix?: string;
  className?: string;
  readOnly?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    if (!onSave || draft.trim() === value) return;
    onSave(draft.trim());
  };
  return (
    <span
      className={cn(
        "flex h-9 items-center rounded-[9px] bg-hover-soft px-3 transition-colors focus-within:bg-hover sm:h-8 sm:px-2.5",
        CONTROL_W,
        readOnly && "bg-transparent px-0 sm:px-0",
        className,
      )}
    >
      {prefix && <span className="whitespace-nowrap text-faint">{prefix}</span>}
      <input
        id={id}
        type={inputType}
        value={draft}
        readOnly={readOnly}
        inputMode={inputMode}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setDraft(value);
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
        }}
        placeholder={placeholder}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ghost",
          readOnly && "text-muted sm:text-right",
        )}
      />
    </span>
  );
}

export function SelectMenu<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "inline-flex h-9 min-w-[112px] items-center justify-between gap-2 rounded-[9px] bg-hover-soft px-3 text-ink transition-colors hover:bg-hover data-[state=open]:bg-hover sm:h-8 sm:px-2.5",
            className,
          )}
        >
          <span className="truncate tabular-nums">{current}</span>
          <CaretDown size={11} className="shrink-0 text-faint" />
        </button>
      </MenuTrigger>
      <MenuContent
        align="end"
        className="max-h-[min(340px,60svh)] overflow-y-auto"
      >
        {options.map((o) => (
          <MenuItem
            key={o.value}
            checked={o.value === value}
            onSelect={() => onChange(o.value)}
            className={o.hint ? "h-auto py-1.5" : undefined}
          >
            {o.hint ? (
              <span className="flex flex-col leading-tight">
                <span>{o.label}</span>
                <span className="text-[11px] text-faint">{o.hint}</span>
              </span>
            ) : (
              <span className="tabular-nums">{o.label}</span>
            )}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex rounded-[9px] bg-hover-soft p-0.5 max-w-max",
        className,
      )}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative h-8 flex-1 whitespace-nowrap rounded-[7px] px-3 text-[12px] font-medium transition-colors sm:h-7 sm:flex-none sm:px-2.5 ",
              on ? "text-ink" : "text-muted hover:text-ink-2",
            )}
          >
            {on && (
              <motion.span
                layoutId={`seg-${label}`}
                transition={{
                  type: "spring",
                  stiffness: 520,
                  damping: 40,
                  mass: 0.7,
                }}
                className="absolute inset-0 rounded-[7px] bg-bg"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Confirmation for destructive actions. Optionally asks the person to type a word. */
export function Confirm({
  open,
  onOpenChange,
  title,
  body,
  action,
  confirmWord,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  body: string;
  action: string;
  confirmWord?: string;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const ready = !confirmWord || typed === confirmWord;
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setTyped("");
  };
  return (
    <Modal open={open} onOpenChange={close} title={title} description={body}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          onConfirm();
          close(false);
        }}
      >
        {confirmWord && (
          <label className="flex flex-col gap-1.5">
            <span className="text-muted">
              Type <span className="font-medium text-ink">{confirmWord}</span>{" "}
              to confirm
            </span>
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="h-10 rounded-[10px] bg-hover-soft px-3 text-[16px] text-ink outline-none transition-colors focus:bg-hover sm:h-9 sm:text-[13px]"
            />
          </label>
        )}
        <div className="flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="soft"
            disabled={!ready}
            className={DANGER_TEXT}
          >
            {action}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
