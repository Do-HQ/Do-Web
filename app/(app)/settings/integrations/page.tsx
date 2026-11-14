import { Suspense } from "react";
import { IntegrationSettings } from "@/components/settings/sections";

export const metadata = { title: "Integrations · Settings" };

export default function Page() {
  return (
    <Suspense>
      <IntegrationSettings />
    </Suspense>
  );
}
