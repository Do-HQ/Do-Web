import { Suspense } from "react";
import { IntegrationSettings } from "@/components/settings/sections";

export const metadata = { title: "Connections · Settings" };

export default function Page() {
  return (
    <Suspense>
      <IntegrationSettings />
    </Suspense>
  );
}
