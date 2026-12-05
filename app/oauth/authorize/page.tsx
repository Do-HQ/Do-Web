import { Suspense } from "react";
import { AuthorizeView } from "@/components/oauth/authorize-view";

export const metadata = { title: "Connect an app" };

/** Where an MCP app (Claude.ai, ChatGPT) sends you to approve it as an agent. */
export default function AuthorizePage() {
  return (
    <Suspense>
      <AuthorizeView />
    </Suspense>
  );
}
