import type { MetadataRoute } from "next";

const appUrl = process.env.SQUIRCLE_APP_URL || "http://localhost:3200";

/** The public pages can be indexed; the workspace and the API can't. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/pricing", "/blog", "/about", "/privacy", "/terms", "/sign-in", "/sign-up"],
      disallow: ["/api/", "/oauth/", "/home", "/needs", "/inbox", "/agents", "/team", "/calendar", "/projects", "/p/", "/settings", "/new", "/invite", "/onboarding", "/verify"],
    },
    host: appUrl,
  };
}
