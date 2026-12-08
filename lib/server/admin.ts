import "server-only";
import { notFound, redirect } from "next/navigation";
import { backend, BackendError } from "@/lib/server/backend";
import { sessionToken } from "@/lib/server/session";

/**
 * The site admin pages (/admin) are for the people who run Squircle itself:
 * the sign-in emails listed in the API's SITE_ADMINS. The API decides who
 * that is on every call; this only chooses what to show someone who isn't.
 */

/** The admin's session, for calls to the API. Anyone else never gets past this. */
export async function requireSiteAdmin(): Promise<string> {
  const session = await sessionToken();
  if (!session) redirect("/sign-in?next=/admin");
  try {
    await backend("/v1/admin/me", { session });
  } catch (err) {
    if (err instanceof BackendError && err.status === 401) redirect("/sign-in?next=/admin");
    // Everyone else sees the same page as for an address that doesn't exist.
    if (err instanceof BackendError && err.status === 404) notFound();
    throw err;
  }
  return session;
}
