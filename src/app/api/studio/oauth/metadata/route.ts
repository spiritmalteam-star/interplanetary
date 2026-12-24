import { NextRequest, NextResponse } from "next/server";
import { studioOrigin } from "@/lib/server/studio/server";

/* GET /.well-known/oauth-authorization-server (rewritten here) — RFC 8414 metadata for the M.E. Studio connector */
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const o = studioOrigin(req.nextUrl.origin);
  return NextResponse.json(
    {
      issuer: o,
      authorization_endpoint: `${o}/api/studio/oauth/authorize`,
      token_endpoint: `${o}/api/studio/oauth/token`,
      registration_endpoint: `${o}/api/studio/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["studio"],
    },
    { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } }
  );
}
