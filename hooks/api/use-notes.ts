"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { noteService } from "@/services";
import type { ApiNote } from "@/lib/api/types";

export const noteKeys = {
  list: ["notes"] as const,
  one: (id: string) => ["notes", id] as const,
};

/** Your notes first, then the ones teammates shared. Your first, blank note is made the first time. */
export function useNotes() {
  return useQuery({ queryKey: noteKeys.list, queryFn: noteService.list });
}

/** One note with its canvas. */
export function useNote(id: string | null) {
  return useQuery({ queryKey: noteKeys.one(id ?? ""), queryFn: () => noteService.get(id!), enabled: !!id, staleTime: Infinity });
}

export function useNoteActions() {
  const qc = useQueryClient();
  // Keep the list's row (title, sharing, last changed) in step with a save.
  const patchRow = (n: Partial<ApiNote> & { id: string }) =>
    qc.setQueryData<ApiNote[]>(noteKeys.list, (old) => old?.map((x) => (x.id === n.id ? { ...x, ...n } : x)));

  const create = useMutation({
    mutationFn: () => noteService.create(),
    onSuccess: (n) => {
      qc.setQueryData<ApiNote[]>(noteKeys.list, (old = []) => [n, ...old]);
      qc.setQueryData(noteKeys.one(n.id), n);
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => noteService.remove(id),
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiNote[]>(noteKeys.list);
      qc.setQueryData<ApiNote[]>(noteKeys.list, (old) => old?.filter((x) => x.id !== id));
      return { prev };
    },
    onError: (e, _id, ctx) => {
      qc.setQueryData(noteKeys.list, ctx?.prev);
      toast.error(e.message);
    },
  });
  /** Title and sharing: shown at once, saved right away. */
  const update = useMutation({
    mutationFn: ({ id, ...patch }: { id: string; title?: string; shared?: boolean }) => noteService.update(id, patch),
    onMutate: (p) => {
      patchRow(p);
      qc.setQueryData<ApiNote>(noteKeys.one(p.id), (old) => old && { ...old, ...p });
    },
    onSuccess: (n) => patchRow({ id: n.id, updatedAt: n.updatedAt }),
    onError: (e) => {
      toast.error(e.message);
      qc.invalidateQueries({ queryKey: noteKeys.list });
    },
  });
  return { create, remove, update, patchRow };
}

/** Puts a picture on a note; resolves to the picture's id. */
export async function uploadNoteImage(noteId: string, file: Blob): Promise<string> {
  const res = await fetch(`/api/notes/${noteId}/images`, { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message ?? "That picture didn't upload. Try again.");
  return body.id as string;
}
