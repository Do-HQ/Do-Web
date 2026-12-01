"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { useConnected, useSlackChannels } from "@/hooks/api/use-integrations";
import { integrationService } from "@/services";

/** "Save to Google Docs" and "Send to Slack" for a task's work. Shown only for tools the workspace has connected. */
export function ShareWork({ taskId, outputId }: { taskId: string; outputId?: string }) {
  const google = useConnected("google");
  const slack = useConnected("slack");
  const [slackOpen, setSlackOpen] = useState(false);

  const docs = useMutation({
    mutationFn: () => integrationService.toDocs(taskId, outputId),
    onSuccess: ({ url }) => toast.success("Saved to Google Docs", { action: { label: "Open", onClick: () => window.open(url, "_blank", "noopener,noreferrer") } }),
    onError: (err) => toast.error(err.message),
  });

  if (!google && !slack) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {google && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => docs.mutate()} disabled={docs.isPending}>
          <BrandLogo brand="googleDocs" size={14} />
          {docs.isPending ? "Saving…" : "Save to Google Docs"}
        </Button>
      )}
      {slack && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => setSlackOpen(true)}>
          <BrandLogo brand="slack" size={13} />
          Send to Slack
        </Button>
      )}
      {slack && <SlackDialog open={slackOpen} onOpenChange={setSlackOpen} taskId={taskId} outputId={outputId} />}
    </div>
  );
}

function SlackDialog({ open, onOpenChange, taskId, outputId }: { open: boolean; onOpenChange: (o: boolean) => void; taskId: string; outputId?: string }) {
  const { data, isPending, isError, error } = useSlackChannels(open);
  const [channel, setChannel] = useState("");
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: () => integrationService.toSlack(taskId, channel, note.trim(), outputId),
    onSuccess: ({ url }) => {
      const name = data?.find((c) => c.id === channel)?.name;
      toast.success(`Sent to #${name ?? "Slack"}`, url ? { action: { label: "Open", onClick: () => window.open(url, "_blank", "noopener,noreferrer") } } : undefined);
      setNote("");
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Send to Slack" description="Posts this work to a channel, with a link back to the project.">
      <form
        className="flex flex-col gap-3 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (channel) send.mutate();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Channel</span>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            disabled={isPending || isError}
            className="h-9 rounded-[9px] bg-hover-soft px-2.5 text-[16px] text-ink outline-none focus:bg-hover sm:text-[13px]"
          >
            <option value="">{isPending ? "Loading channels…" : isError ? "Couldn't load channels" : "Pick a channel"}</option>
            {data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.private ? "🔒 " : "#"}
                {c.name}
              </option>
            ))}
          </select>
          {isError && <span className="text-[12px] text-faint">{(error as Error).message}</span>}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Add context for the channel"
            className="resize-none rounded-[9px] bg-hover-soft px-3 py-2 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
          />
        </label>
        <p className="text-[12px] text-faint">For a private channel, invite the Squircle app to it in Slack first.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" className="gap-2" disabled={!channel || send.isPending}>
            <BrandLogo brand="slack" size={13} />
            {send.isPending ? "Sending…" : "Send to Slack"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
