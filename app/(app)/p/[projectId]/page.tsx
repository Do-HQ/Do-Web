import { notFound, redirect } from "next/navigation";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ProjectViewClient } from "@/components/project/project-view-client";
import { backend, BackendError } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";
import { getQueryClient, qk } from "@/lib/query-client";
import { toProject, toTask, type ApiBlock, type ApiProject, type ApiTask } from "@/lib/api/types";

type Props = { params: Promise<{ projectId: string }> };

const ID = /^[0-9a-fA-F-]{36}$/;

async function load(projectId: string) {
  if (!ID.test(projectId)) return null;
  try {
    const r = await backend<{ project: ApiProject; tasks: ApiTask[]; blocks?: ApiBlock[] }>(`/v1/projects/${projectId}`, { session: await sessionToken(), workspace: await activeWorkspace() });
    return { project: toProject(r.project), tasks: r.tasks.map(toTask), blocks: r.blocks ?? [] };
  } catch (e) {
    if (e instanceof BackendError && e.status === 404) return null;
    if (e instanceof BackendError && e.status === 401) redirect(`/sign-in?next=/p/${projectId}`);
    if (e instanceof BackendError && e.code === "no_workspace") redirect("/onboarding");
    throw e;
  }
}

export async function generateMetadata({ params }: Props) {
  const data = await load((await params).projectId).catch(() => null);
  return { title: data?.project.name ?? "Project" };
}

/**
 * Server component: loads the project on the server (through the private
 * API) and hands it to the browser's query cache, so the page paints with
 * real data and the hooks take over from there.
 */
export default async function ProjectPage({ params }: Props) {
  const { projectId } = await params;
  const data = await load(projectId);
  if (!data) notFound();

  const qc = getQueryClient();
  qc.setQueryData(qk.project(projectId), data);

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <ProjectViewClient project={data.project} />
    </HydrationBoundary>
  );
}
