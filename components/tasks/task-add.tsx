"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { useState } from "react";
import { Plus } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

/** Linear-style inline add: type, press Enter. Agent-first by default. */
export function TaskAdd({ inputId }: { inputId: string }) {
  const [value, setValue] = useState("");
  const { add: addTask } = useTaskActions();
  const auto = useProject((s) => s.autoAssign);
  const setAuto = useProject((s) => s.setAutoAssign);

  return (
    <div className="flex h-[38px] items-center gap-2.5 rounded-[9px] px-2.5 transition-colors focus-within:bg-hover-soft">
      <Plus size={14} className="text-faint" />
      <label htmlFor={inputId} className="sr-only">
        New task
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            addTask(value);
            setValue("");
          }
        }}
        placeholder={auto ? "Add a task and press Enter. An agent will pick it up." : "Add a task and press Enter. It will be assigned to you."}
        className="h-9 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none"
      />
      <button
        type="button"
        aria-pressed={auto}
        onClick={() => setAuto(!auto)}
        className={cn(
          "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-sm px-2 text-[12px] font-medium transition-colors duration-200",
          auto ? "bg-accent-soft text-accent-ink" : "bg-hover text-muted",
        )}
      >
        {auto ? "Auto-assign" : "Assign to me"}
      </button>
      <Kbd>↵</Kbd>
    </div>
  );
}
