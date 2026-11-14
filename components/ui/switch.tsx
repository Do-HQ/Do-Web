"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

/** Light switch: soft orange track + orange knob when on, never a solid black track. */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer inline-flex h-5 w-[34px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
        "bg-track data-[state=checked]:bg-accent-soft",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block size-4 rounded-full bg-bg transition-[transform,background-color] duration-200 ease-[var(--ease-out)]",
          "data-[state=checked]:translate-x-[14px] data-[state=checked]:bg-accent",
        )}
      />
    </SwitchPrimitive.Root>
  );
}
