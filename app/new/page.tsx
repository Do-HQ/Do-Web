import { FlowHeader } from "@/components/new/flow-header";
import { StartView } from "@/components/new/start-view";

export const metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <>
      <FlowHeader crumbs={[{ label: "New project" }]} />
      <StartView />
    </>
  );
}
