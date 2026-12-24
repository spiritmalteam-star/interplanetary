import { NextRequest, NextResponse } from "next/server";
import { studioOrigin } from "@/lib/server/studio/server";

/* GET /.well-known/oauth-protected-resource[/api/studio/mcp] (rewritten here) — RFC 9728: the Studio MCP and who guards it */
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const o = studioOrigin(req.nextUrl.origin);
  return NextResponse.json(
    { resource: `${o}/api/studio/mcp`, authorization_servers: [o], scopes_supported: ["studio"], bearer_methods_supported: ["header"], resource_name: "M.E. Studio (ReflectMe founders)" },
    { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } }
  );
}
