import { NextResponse, type NextRequest } from "next/server";
import { openCors, publicOrigin } from "@/lib/server/origin";

/** OAuth authorization server metadata (RFC 8414) for MCP apps. */
export function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["mcp"],
    },
    { headers: { ...openCors, "Cache-Control": "public, max-age=3600" } },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}
