import { redirect } from "next/navigation";

/** Integrations is now Connections. */
export default function Page() {
  redirect("/settings/connections");
}
