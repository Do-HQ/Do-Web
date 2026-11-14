"use client";

import dynamic from "next/dynamic";
import type { Project } from "@/lib/types";

/**
 * The project page is interactive app state (zustand store, Radix menus,
 * Motion layout) with nothing worth server-rendering. Rendering it only in
 * the browser avoids a server/client useId mismatch on Radix ids and keeps
 * first paint calm with a quiet skeleton.
 */
const ProjectView = dynamic(() => import("./project-view").then((m) => m.ProjectView), {
  ssr: false,
  loading: () => <ProjectSkeleton />,
});

function ProjectSkeleton() {
  const bar = "block rounded-md bg-hover-soft";
  return (
    <div aria-hidden className="px-4 pt-[60px] sm:px-6 md:px-16">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-3">
        <span className={`${bar} size-11 rounded-[14px]`} />
        <span className={`${bar} h-8 w-64`} />
        <span className={`${bar} h-4 w-96 max-w-full`} />
        <span className={`${bar} mt-10 h-24 max-w-[680px]`} />
        <span className={`${bar} mt-8 h-64`} />
      </div>
    </div>
  );
}

export function ProjectViewClient({ project }: { project: Project }) {
  return <ProjectView project={project} />;
}
