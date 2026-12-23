import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { effectiveDoors, whopConfig } from "@/lib/server/payments/whop/config";
import { whopSwitches } from "@/lib/server/whop/oauth";
import { isWhopPlaceholderEmail, mayUnlink } from "@/lib/server/whop/oauth-core";
import { publicOrigin } from "@/app/api/auth/google/callback/route";

/* GET — the ways into this account (Google, email and password, Whop), names only.
   POST { action: "unlink", provider: "whop" } — remove the Whop link, only when another way in remains and the sign-in is recent.
   Unlinking never cancels a membership and never erases a payment record. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function facts(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, passwordHash: true, googleSub: true, role: true } });
  const whop = await D.externalIdentity?.findUnique?.({ where: { userId_provider: { userId, provider: "whop" } } }).catch(() => null);
  return { u, whop };
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: H });
  const { u, whop } = await facts(user.id);
  const c = whopConfig();
  return NextResponse.json({
    google: !!u?.googleSub,
    password: !!u?.passwordHash && !isWhopPlaceholderEmail(u?.email),
    email: u && !isWhopPlaceholderEmail(u.email) ? u.email : null,
    whop: whop ? { username: whop.username ?? null, linkedAt: whop.linkedAt } : null,
    /* the founder's account is never linked to Whop */
    whopLinkable: effectiveDoors(c, await whopSwitches()).auth && u?.role !== "ADMIN",
  }, { headers: H });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: H });
  const from = req.headers.get("origin");
  if (from && new URL(from).host !== req.nextUrl.host && new URL(from).host !== new URL(publicOrigin(req.nextUrl.origin)).host) return NextResponse.json({ error: "Refused." }, { status: 403, headers: H });
  const body = (await req.json().catch(() => null)) as { action?: string; provider?: string } | null;
  if (body?.action !== "unlink" || body.provider !== "whop") return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
  const { u, whop } = await facts(user.id);
  if (!u || !whop) return NextResponse.json({ error: "Whop is not linked." }, { status: 404, headers: H });
  const ok = mayUnlink({ hasPassword: !!u.passwordHash, hasGoogle: !!u.googleSub, email: u.email, sessionIssuedAt: user.issuedAt ?? null });
  if (!ok.ok) {
    return NextResponse.json(
      { error: ok.reason === "last_login" ? "Whop is your only way to sign in. Add another way first." : "For your safety, sign in again, then unlink within 15 minutes.", code: ok.reason },
      { status: 409, headers: H }
    );
  }
  await D.externalIdentity.delete({ where: { userId_provider: { userId: user.id, provider: "whop" } } });
  await db.systemEvent.create({ data: { eventId: `whop:unlink:${user.id}:${Date.now()}`, type: "whop.auth.unlink", actorType: "user", actorId: user.id, source: "whop", correlationId: user.id, payload: "{}", deliveredAt: new Date() } }).catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: H });
}
