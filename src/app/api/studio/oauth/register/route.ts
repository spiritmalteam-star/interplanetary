import { NextRequest, NextResponse } from "next/server";
import { NO_STORE, disabled, oauthError, studioEnabled, studioKey } from "@/lib/server/studio/server";
import { mint, redirectAllowed } from "@/lib/server/studio/tokens";
import { rateLimit } from "@/lib/server/rate-limit";

/* POST /api/studio/oauth/register — RFC 7591 dynamic client registration. Only Claude's own connector callbacks may register;
   the client id IS the signed list of its redirect URIs (no table). Registering grants nothing: the founder's Allow does. */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!studioEnabled()) return disabled();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!rateLimit(`studio-register:${ip}`, { limit: 20, windowMs: 3600_000 }).ok) return oauthError("too_many_requests", 429);
  const b = (await req.json().catch(() => null)) as { redirect_uris?: unknown; client_name?: unknown } | null;
  const uris = Array.isArray(b?.redirect_uris) ? b!.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (!uris.length || uris.length > 4 || !uris.every(redirectAllowed)) return oauthError("invalid_redirect_uri", 400, "Only Claude's connector callback may register.");
  const name = typeof b?.client_name === "string" ? b.client_name.slice(0, 80) : "Claude";
  const client_id = mint(await studioKey(), "client", { ru: uris, n: name });
  return NextResponse.json(
    { client_id, client_name: name, redirect_uris: uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none", client_id_issued_at: Math.floor(Date.now() / 1000) },
    { status: 201, headers: NO_STORE }
  );
}
