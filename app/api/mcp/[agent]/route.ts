import type { NextRequest } from "next/server";
import { handleMCP, mcpNotHere, mcpOptions } from "@/lib/server/mcp";

/** One agent's own MCP address: only that agent's key or sign-in works here. See lib/server/mcp.ts. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ agent: string }> }) {
  return handleMCP(req, (await params).agent);
}

export const OPTIONS = mcpOptions;
export const GET = mcpNotHere;
export const DELETE = mcpNotHere;
export const dynamic = "force-dynamic";
export const maxDuration = 60;
