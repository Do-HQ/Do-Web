import type { NextRequest } from "next/server";
import { handleMCP, mcpNotHere, mcpOptions } from "@/lib/server/mcp";

/** The shared MCP address: works with any agent's key or sign-in. See lib/server/mcp.ts. */
export function POST(req: NextRequest) {
  return handleMCP(req);
}

export const OPTIONS = mcpOptions;
export const GET = mcpNotHere;
export const DELETE = mcpNotHere;
export const dynamic = "force-dynamic";
// get_answer can wait up to 50 seconds for a person's reply.
export const maxDuration = 60;
