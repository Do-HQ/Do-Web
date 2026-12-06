import { NextResponse, type NextRequest } from "next/server";
import { openCors, publicOrigin } from "@/lib/server/origin";

/**
 * OAuth protected resource metadata (RFC 9728) for the MCP server: where an
 * MCP app signs in. Served at the root, at /api/mcp's suffixed path, and at
 * each agent's own address (/api/mcp/<agent id>), whose resource the consent
 * page reads to know which agent is signing in.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const origin = publicOrigin(req);
  const path = (await params).path ?? [];
  const agent = path.length === 3 && path[0] === "api" && path[1] === "mcp" && /^[0-9a-f-]{36}$/i.test(path[2]) ? path[2] : null;
  return NextResponse.json(
    {
      resource: agent ? `${origin}/api/mcp/${agent}` : `${origin}/api/mcp`,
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
