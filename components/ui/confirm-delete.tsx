"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * The small "Delete …? This can't be undone." popover that opens from a
 * delete button, the same one a task uses. `children` is the button.
 */
export function ConfirmDelete({
  children,
  question,
  action,
  onConfirm,
}: {
  children: React.ReactNode;
  /** "Delete SQ-12? This can't be undone." */
  question: React.ReactNode;
  /** The button's words: "Delete task", "Delete comment". */
  action: string;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-[220px] p-3">
        <p className="mb-2.5 text-pretty">{question}</p>
        <Button
          variant="soft"
          size="sm"
          className="w-full text-[#B42318] dark:text-[#F97066]"
          onClick={() => {
            setOpen(false);
            onConfirm();
          }}
        >
          {action}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
