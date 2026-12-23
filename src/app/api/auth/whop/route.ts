import { NextRequest, NextResponse } from "next/server";
import { derivedCookieKey, ensureSteadySecret, getSessionUser, requestIsSecure } from "@/lib/server/access";
import { effectiveDoors, whopConfig } from "@/lib/server/payments/whop/config";
import { whopDiscovery, whopSwitches } from "@/lib/server/whop/oauth";
import { authorizeUrl, OAUTH_TTL_MS, pkcePair, randomToken, sealOAuthCookie, WHOP_OAUTH_COOKIE, type WhopIntent } from "@/lib/server/whop/oauth-core";
import { publicOrigin, safeReturnPath } from "../google/callback/route";

/* GET /api/auth/whop?next=/path&intent=login|link — Continue with Whop.
   Closed unless WHOP_AUTH_ENABLED=true and the keys are set (and the founder's emergency switch is not off).
   PKCE (S256), state and nonce travel in a signed httpOnly cookie for ten minutes; nothing reaches localStorage. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req.nextUrl.origin);
  const c = whopConfig();
  const doors = effectiveDoors(c, await whopSwitches());
  const back = (reason: string) => {
    const res = NextResponse.redirect(`${origin}/?whop=${encodeURIComponent(reason)}`);
    res.headers.set("cache-control", "private, no-store");
    return res;
  };
  if (!doors.auth) return back("closed");
  const intent: WhopIntent = req.nextUrl.searchParams.get("intent") === "link" ? "link" : "login";
  let uid: string | null = null;
  if (intent === "link") {
    const user = await getSessionUser(req);
    if (!user || user.email.startsWith("anon:") || user.id.startsWith("stateless:")) return back("sign_in_first");
    uid = user.id;
  }
  const disc = await whopDiscovery(c);
  if (!disc) return back("unavailable");
  await ensureSteadySecret();
  const { verifier, challenge } = pkcePair();
  const state = randomToken();
  const nonce = randomToken();
  const sealed = sealOAuthCookie({ s: state, v: verifier, n: nonce, r: safeReturnPath(req.nextUrl.searchParams.get("next")), i: intent, u: uid, exp: Date.now() + OAUTH_TTL_MS }, derivedCookieKey("whop-oauth"));
  const res = NextResponse.redirect(authorizeUrl(disc.d, { clientId: c.clientId, redirectUri: c.redirectUri, state, nonce, challenge }));
  res.headers.set("cache-control", "private, no-store");
  res.cookies.set(WHOP_OAUTH_COOKIE, sealed, { httpOnly: true, sameSite: "lax", secure: requestIsSecure(req), path: "/api/auth/whop", maxAge: OAUTH_TTL_MS / 1000 });
  return res;
}
