import { NextResponse, type NextRequest } from "next/server";
import { openCors, publicOrigin } from "@/lib/server/origin";

/**
 * OAuth protected resource metadata (RFC 9728) for the MCP server: where an
 * MCP app signs in. Served at the root and at /api/mcp's suffixed path.
 */
export function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      resource_name: "Squircle",
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: ["mcp"],
    },
    { headers: { ...openCors, "Cache-Control": "public, max-age=3600" } },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}
