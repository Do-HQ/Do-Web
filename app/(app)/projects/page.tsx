import Link from "next/link";
import { ProjectList } from "@/components/projects/project-list";
import { PageBar, PageBody, PageHeader } from "@/components/ui/page";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <>
      <PageBar crumbs={[{ label: "Projects" }]}>
        <Button asChild variant="ghost">
          <Link href="/new">New project</Link>
        </Button>
      </PageBar>
      <PageBody className="flex flex-col gap-10">
        <PageHeader title="Projects" lead="Everything your team and its agents are working on." />
        <ProjectList showSummary showArchived />
      </PageBody>
    </>
  );
}
