import { NextResponse, type NextRequest } from "next/server";
import { openCors, publicOrigin } from "@/lib/server/origin";

/**
 * Squircle's A2A Agent Card: how other agents find it and send it work.
 * Each outside agent connects first (Agents → Connect an agent → Another
 * agent) and sends its key as a bearer token.
 */
export function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  return NextResponse.json(
    {
      protocolVersion: "0.3.0",
      name: "Squircle",
      description:
        "A workspace where people and agents track work together. Send it a task: it's created in the workspace for the teammate you name, and you can follow its status and get the work back.",
      url: `${origin}/api/a2a`,
      preferredTransport: "JSONRPC",
      version: "1.0.0",
      provider: { organization: "Squircle", url: origin },
      capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
      defaultInputModes: ["text/plain"],
      defaultOutputModes: ["text/plain", "application/json"],
      securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "The agent key from your connected agent's page in Squircle." } },
      security: [{ bearer: [] }],
      skills: [
        {
          id: "create-task",
          name: "Hand off a task",
          description:
            "Send what you need in a text part: the first line becomes the task, the rest its brief. Optional metadata: project (a project name) and assignTo (a person's or agent's name). Poll tasks/get for status and artifacts.",
          tags: ["tasks", "delegation", "project management"],
          examples: ["Write release notes for v2.3\nKeep it short; customers read it."],
          inputModes: ["text/plain"],
          outputModes: ["text/plain", "application/json"],
        },
      ],
    },
    { headers: { ...openCors, "Cache-Control": "public, max-age=3600" } },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}
