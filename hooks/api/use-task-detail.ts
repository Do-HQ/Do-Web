"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { taskService } from "@/services";
import { qk } from "@/lib/query-client";
import type { Step } from "@/lib/agent-steps";
import type { OutputContent } from "@/lib/outputs";

type Detail = Awaited<ReturnType<typeof taskService.detail>>;

/** Steps, outputs and comments for the open task sheet. */
export function useTaskDetail(id: string | null) {
  return useQuery({ queryKey: qk.task(id ?? ""), queryFn: () => taskService.detail(id!), enabled: !!id && !id.startsWith("temp-") });
}

function useDetailPatch(id: string) {
  const qc = useQueryClient();
  return {
    qc,
    set: (fn: (d: Detail) => Detail) => qc.setQueryData<Detail>(qk.task(id), (old) => old && fn(old)),
    snapshot: async () => {
      await qc.cancelQueries({ queryKey: qk.task(id) });
      return qc.getQueryData<Detail>(qk.task(id));
    },
    restore: (prev?: Detail) => qc.setQueryData(qk.task(id), prev),
  };
}

/** Save an edited plan. Shows the new plan at once. */
export function useSaveSteps(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (steps: Step[]) => taskService.saveSteps(taskId, steps),
    onMutate: async (steps) => {
      const prev = await p.snapshot();
      p.set((d) => ({ ...d, steps }));
      return { prev };
    },
    onError: (err, _s, ctx) => {
      p.restore(ctx?.prev);
      toast.error(err.message);
    },
    onSuccess: (steps) => p.set((d) => ({ ...d, steps })),
  });
}

export function useAddComment(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (body: string) => taskService.comment(taskId, body),
    onMutate: async (body) => {
      const prev = await p.snapshot();
      p.set((d) => ({ ...d, comments: [...d.comments, { id: `temp-${Date.now()}`, who: "You", agent: false, time: "now", at: new Date().toISOString(), text: body }] }));
      return { prev };
    },
    onError: (err, _b, ctx) => {
      p.restore(ctx?.prev);
      toast.error(err.message);
    },
    onSettled: () => p.qc.invalidateQueries({ queryKey: qk.task(taskId) }),
  });
}

/** Change your own comment. Shows the new words at once. */
export function useEditComment(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (v: { id: string; text: string }) => taskService.editMessage(v.id, v.text),
    onMutate: async (v) => {
      const prev = await p.snapshot();
      p.set((d) => ({ ...d, comments: d.comments.map((c) => (c.id === v.id ? { ...c, text: v.text, edited: true } : c)) }));
      return { prev };
    },
    onError: (err, _v, ctx) => {
      p.restore(ctx?.prev);
      toast.error(`Couldn't save your edit: ${err.message}`);
    },
    onSettled: () => p.qc.invalidateQueries({ queryKey: qk.task(taskId) }),
  });
}

/** Delete a comment: your own, or anyone's if you're an admin. Gone at once. */
export function useDeleteComment(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (id: string) => taskService.deleteMessage(id),
    onMutate: async (id) => {
      const prev = await p.snapshot();
      p.set((d) => ({ ...d, comments: d.comments.filter((c) => c.id !== id) }));
      return { prev };
    },
    onError: (err, _id, ctx) => {
      p.restore(ctx?.prev);
      toast.error(`Couldn't delete it: ${err.message}`);
    },
    onSuccess: () => toast.success("Comment deleted"),
  });
}

/** Delete a piece of work and all its versions: one you added, or any if you're an admin. */
export function useDeleteOutput(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (outputId: string) => taskService.deleteOutput(taskId, outputId),
    onMutate: async (outputId) => {
      const prev = await p.snapshot();
      p.set((d) => ({ ...d, outputs: d.outputs.filter((o) => o.id !== outputId) }));
      return { prev };
    },
    onError: (err, _id, ctx) => {
      p.restore(ctx?.prev);
      toast.error(`Couldn't delete it: ${err.message}`);
    },
    onSuccess: (outputs) => {
      p.set((d) => ({ ...d, outputs }));
      toast.success("Deleted");
    },
  });
}

/** Save a person's edit to an output. Quick successive edits fold into one version on the server. */
export function useSaveOutput(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: (o: { title: string; content: OutputContent; note?: string; newVersion?: boolean }) => taskService.saveOutput(taskId, o),
    onSuccess: (outputs) => p.set((d) => ({ ...d, outputs })),
    onError: (err) => toast.error(`Couldn't save your edit: ${err.message}`),
  });
}

/** A person adds their own piece of work to the task (a doc, table, checklist or email). Resolves to the new output's id. */
export function useAddOutput(taskId: string) {
  const p = useDetailPatch(taskId);
  return useMutation({
    mutationFn: async (o: { title: string; content: OutputContent; before: string[] }) => {
      const outputs = await taskService.saveOutput(taskId, { title: o.title, content: o.content, create: true });
      return { outputs, id: outputs.find((x) => !o.before.includes(x.id))?.id };
    },
    onSuccess: ({ outputs }) => p.set((d) => ({ ...d, outputs })),
    onError: (err) => toast.error(`Couldn't add it: ${err.message}`),
  });
}

/** Tell the task's agent what to change in its work. The note shows as a comment; the task opens again. */
export function useAskForChanges(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { note: string; agentId?: string }) => taskService.askForChanges(taskId, v.note, v.agentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.task(taskId) });
      qc.invalidateQueries({ queryKey: ["project"] });
    },
    onError: (err) => toast.error(err.message),
  });
}
