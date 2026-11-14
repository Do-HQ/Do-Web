"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fileService, type ApiFile } from "@/services";
import { qk } from "@/lib/query-client";

const isId = (id: string) => /^[0-9a-fA-F-]{36}$/.test(id);

/** A Files block's files. Live updates keep everyone's list current. */
export function useFiles(blockId: string) {
  return useQuery({ queryKey: qk.files(blockId), queryFn: () => fileService.list(blockId), enabled: isId(blockId), staleTime: 60_000 });
}

/** Adds a just-uploaded file to the list without waiting for a refetch. */
export function useAddUploaded(blockId: string) {
  const qc = useQueryClient();
  return (f: ApiFile) => qc.setQueryData<ApiFile[]>(qk.files(blockId), (old = []) => (old.some((x) => x.id === f.id) ? old : [...old, f]));
}

/** Removes a file at once, with Undo (the server keeps it for a week). */
export function useRemoveFile(blockId: string) {
  const qc = useQueryClient();
  const key = qk.files(blockId);
  const restore = useMutation({
    mutationFn: (id: string) => fileService.restore(id),
    onSuccess: (f) => qc.setQueryData<ApiFile[]>(key, (old = []) => (old.some((x) => x.id === f.id) ? old : [...old, f].sort((a, b) => a.createdAt.localeCompare(b.createdAt)))),
    onError: (err) => toast.error(err.message),
  });
  return useMutation({
    mutationFn: (f: ApiFile) => fileService.remove(f.id),
    onMutate: async (f) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<ApiFile[]>(key);
      qc.setQueryData<ApiFile[]>(key, (old = []) => old.filter((x) => x.id !== f.id));
      return { before };
    },
    onSuccess: (_, f) => toast.success(`Removed ${f.name}`, { action: { label: "Undo", onClick: () => restore.mutate(f.id) } }),
    onError: (err, _, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
      toast.error(err.message);
    },
  });
}
