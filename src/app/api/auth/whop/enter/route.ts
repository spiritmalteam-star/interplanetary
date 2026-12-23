import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { whopDoors } from "@/lib/server/whop/oauth";
import { publicOrigin } from "../../google/callback/route";

/* GET /api/auth/whop/enter — where "Open the Mirror" in the Whop app lands (top level, on reflectme.space).
   Already signed in here → straight into the Mirror (no second sign-in). Otherwise → Continue with Whop (OAuth with PKCE), which returns
   to the Mirror; Whop remembers the consent, so it is usually one tap. Nothing about the viewer travels in this URL. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req.nextUrl.origin);
  const user = await getSessionUser(req).catch(() => null);
  const signedIn = !!user && !user.email.startsWith("anon:") && !user.id.startsWith("stateless:");
  const go = (path: string) => {
    const res = NextResponse.redirect(`${origin}${path}`);
    res.headers.set("cache-control", "private, no-store");
    return res;
  };
  if (signedIn) return go("/");
  return (await whopDoors()).auth ? go(`/api/auth/whop?next=${encodeURIComponent("/")}`) : go("/");
}
