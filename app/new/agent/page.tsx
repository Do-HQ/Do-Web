import { Suspense } from "react";
import { FlowHeader } from "@/components/new/flow-header";
import { ConnectView } from "@/components/agents/connect-view";

export const metadata = { title: "Connect an agent" };

export default function ConnectAgentPage() {
  return (
    <>
      <FlowHeader crumbs={[{ label: "Agents", href: "/agents" }, { label: "Connect an agent" }]} closeHref="/agents" />
      <Suspense>
        <ConnectView />
      </Suspense>
    </>
  );
}
