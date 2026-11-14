"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCreateWorkspace, useSwitchWorkspace } from "@/hooks/api/use-auth";
import { DANGER_TEXT } from "@/components/settings/settings-ui";
import { cn } from "@/lib/utils";

/** Name a new workspace, then open it. You're its admin. */
export function NewWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateWorkspace();
  const switchTo = useSwitchWorkspace();
  const busy = create.isPending || switchTo.isPending;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim())
      return setError("Give your workspace a name. You can change it later.");
    setError(null);
    create.mutate(name.trim(), {
      onSuccess: (ws) => {
        switchTo.mutate(ws.id, {
          onSuccess() {
            onOpenChange(false);
          },
          onError: (er) => setError(er.message),
        });
      },
      onError: (er) => setError(er.message),
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        onOpenChange(o);
        if (!o) {
          setName("");
          setError(null);
        }
      }}
      title="New workspace"
      description="A separate space with its own projects, agents and people. You'll be its admin."
      className="sm:max-w-md"
    >
      <form onSubmit={submit} className="flex flex-col gap-3 pt-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">
            Workspace name
          </span>
          <input
            autoFocus
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="Usually your team or company name"
            aria-invalid={!!error}
            className="h-9 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
          />
        </label>
        {error && (
          <p role="alert" className={cn("text-[12px]", DANGER_TEXT)}>
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="submit" variant="accent" disabled={busy}>
            {busy ? "Creating…" : "Create workspace"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
