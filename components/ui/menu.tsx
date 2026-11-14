"use client";

import * as React from "react";
import * as DM from "@radix-ui/react-dropdown-menu";
import { Check } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;
export const MenuGroup = DM.Group;

export function MenuContent({ className, align = "start", sideOffset = 6, ...props }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn("float-surface z-[60] min-w-[200px] rounded-xl bg-float p-1.5 outline-none", className)}
        {...props}
      />
    </DM.Portal>
  );
}

export function MenuItem({
  className,
  icon,
  children,
  hint,
  checked,
  danger,
  ...props
}: React.ComponentProps<typeof DM.Item> & { icon?: React.ReactNode; hint?: string; checked?: boolean; danger?: boolean }) {
  return (
    <DM.Item
      className={cn(
        "flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 text-[13px] outline-none transition-colors data-[highlighted]:bg-float-item",
        danger ? "text-[#B42318] dark:text-[#F97066]" : "text-ink",
        className,
      )}
      {...props}
    >
      {icon && <span className="inline-flex w-4 justify-center text-muted">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {hint && <span className="tabular-nums text-[11px] text-faint">{hint}</span>}
      {checked && <Check size={14} className="text-accent-ink" />}
    </DM.Item>
  );
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <DM.Label className="px-2 pb-1 pt-1.5 text-[12px] text-muted">{children}</DM.Label>;
}

export function MenuSeparator() {
  return <DM.Separator className="my-1 h-px bg-float-item" />;
}
