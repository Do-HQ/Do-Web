import { Suspense } from "react";
import { PlanSettings } from "@/components/settings/sections";

export const metadata = { title: "Plan and usage · Settings" };

export default function Page() {
  return (
    <Suspense>
      <PlanSettings />
    </Suspense>
  );
}
