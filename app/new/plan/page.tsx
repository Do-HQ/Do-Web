import { FlowHeader } from "@/components/new/flow-header";
import { PlanView } from "@/components/new/plan-view";

export const metadata = { title: "Review plan" };

export default function PlanPage() {
  return (
    <>
      <FlowHeader crumbs={[{ label: "New project", href: "/new" }, { label: "Review plan" }]} />
      <PlanView />
    </>
  );
}
