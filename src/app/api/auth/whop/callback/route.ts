import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clearForeignSessionCookies, derivedCookieKey, ensureSteadySecret, getSessionUser, mergeAnonLibrary, readAnonId, setSessionCookie } from "@/lib/server/access";
import { ADMIN_EMAIL } from "@/lib/server/admin";
import { countSignup } from "@/lib/server/signup-count";
import { whopConfig } from "@/lib/server/payments/whop/config";
import { whopDiscovery, whopDoors } from "@/lib/server/whop/oauth";
import { decideWhopSignIn, isWhopUserId, openOAuthCookie, sameString, tokenRequestBody, verifyIdToken, whopPlaceholderEmail, WHOP_OAUTH_COOKIE } from "@/lib/server/whop/oauth-core";
import { publicOrigin } from "../../google/callback/route";

/* GET /api/auth/whop/callback — the return of Continue with Whop.
   state (constant-time) → code exchange with the PKCE verifier → the ID token verified against Whop's JWKS (ES256), issuer, audience,
   expiry and nonce → userinfo (same subject) → one decision (sign in, link, create, or refuse) → a fresh session cookie.
   Whop's tokens are used once and dropped. Whop never opens the founder's account. */
export const dynamic = "force-dynamic";

const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req.nextUrl.origin);
  const c = whopConfig();
  const done = (path: string, reason?: string) => {
    const sep = path.includes("?") ? "&" : "?";
    const res = NextResponse.redirect(`${origin}${path}${reason ? `${sep}whop=${encodeURIComponent(reason)}` : ""}`);
    res.headers.set("cache-control", "private, no-store");
    res.cookies.set(WHOP_OAUTH_COOKIE, "", { path: "/api/auth/whop", maxAge: 0 });
    return res;
  };
  try {
    if (!(await whopDoors(c)).auth) return done("/", "closed");
    await ensureSteadySecret();
    const ck = openOAuthCookie(req.cookies.get(WHOP_OAUTH_COOKIE)?.value, derivedCookieKey("whop-oauth"));
    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    if (req.nextUrl.searchParams.get("error")) return done(ck?.r ?? "/", "cancelled");
    if (!ck || !code || !sameString(state, ck.s)) return done("/", "state");
    const ret = ck.r ?? "/";

    const disc = await whopDiscovery(c);
    if (!disc) return done(ret, "unavailable");
    const tokenRes = await fetch(disc.d.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tokenRequestBody({ code, redirectUri: c.redirectUri, clientId: c.clientId, verifier: ck.v, clientSecret: c.clientSecret || undefined })),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenRes.ok) return done(ret, "token");
    const tokens = (await tokenRes.json()) as { access_token?: string; id_token?: string };
    if (!tokens.access_token || !tokens.id_token) return done(ret, "token");

    let v = verifyIdToken(tokens.id_token, { jwks: disc.jwks as never, issuer: disc.d.issuer, clientId: c.clientId, nonce: ck.n });
    if (!v.ok && v.reason === "key") {
      /* Whop may have rotated its keys since the cache was filled: read them once more */
      const again = await whopDiscovery(c, true);
      if (again) v = verifyIdToken(tokens.id_token, { jwks: again.jwks as never, issuer: again.d.issuer, clientId: c.clientId, nonce: ck.n });
    }
    if (!v.ok) {
      console.warn("[auth/whop] id token refused:", v.reason);
      return done(ret, "token");
    }
    const sub = v.claims.sub;

    const infoRes = await fetch(disc.d.userinfo_endpoint, { headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(8000) });
    const info = infoRes.ok ? ((await infoRes.json()) as { sub?: string; email?: string; email_verified?: boolean; name?: string; preferred_username?: string; picture?: string }) : {};
    if (info.sub && info.sub !== sub) return done(ret, "token");
    if (!isWhopUserId(sub)) return done(ret, "token");
    const email = (info.email ?? v.claims.email ?? "").trim().toLowerCase() || null;
    const emailVerified = (info.email_verified ?? v.claims.email_verified) === true;

    const session = await getSessionUser(req);
    const signedIn = session && !session.email.startsWith("anon:") && !session.id.startsWith("stateless:") ? session : null;
    const bound = await D.externalIdentity.findUnique({ where: { provider_subject: { provider: "whop", subject: sub } } });
    const boundUser = bound ? await db.user.findUnique({ where: { id: bound.userId }, select: { id: true, role: true } }) : null;
    const emailOwner = email && emailVerified ? await db.user.findUnique({ where: { email }, select: { id: true, role: true } }) : null;
    const decision = decideWhopSignIn({
      intent: ck.i,
      sub,
      email,
      emailVerified,
      session: signedIn ? { id: signedIn.id, role: signedIn.role ?? null, email: signedIn.email } : null,
      boundTo: boundUser ? { userId: boundUser.id, role: boundUser.role } : null,
      emailOwner: emailOwner ? { id: emailOwner.id, role: emailOwner.role } : null,
      cookieUser: ck.u,
      founderEmail: ADMIN_EMAIL,
    });
    if (decision.kind === "refuse") {
      if (decision.reason === "founder") console.warn("[auth/whop] a Whop arrival touched the founder's account or email — refused.");
      return done(ret, decision.reason);
    }

    const display = { email, emailVerified, username: info.preferred_username?.slice(0, 60) ?? null };
    let userId: string;
    let version = 0;
    if (decision.kind === "create") {
      const created = await db.$transaction(async (tx) => {
        const T = tx as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
        const u = await tx.user.create({ data: { email: whopPlaceholderEmail(sub), name: (info.name ?? info.preferred_username ?? "").slice(0, 60) || null, image: typeof info.picture === "string" && /^https:\/\//.test(info.picture) ? info.picture : null, provider: "whop", passwordHash: null } });
        await T.externalIdentity.create({ data: { userId: u.id, provider: "whop", subject: sub, ...display, lastLoginAt: new Date() } });
        return u;
      });
      userId = created.id;
      version = created.sessionVersion ?? 0;
      await countSignup(req);
    } else {
      userId = decision.userId;
      if (decision.kind === "link") {
        await D.externalIdentity.upsert({ where: { provider_subject: { provider: "whop", subject: sub } }, create: { userId, provider: "whop", subject: sub, ...display, lastLoginAt: new Date() }, update: { ...display, lastLoginAt: new Date() } });
      } else {
        await D.externalIdentity.update({ where: { provider_subject: { provider: "whop", subject: sub } }, data: { ...display, lastLoginAt: new Date() } });
      }
      const u = await db.user.findUnique({ where: { id: userId }, select: { sessionVersion: true, role: true } });
      if (!u || u.role === "ADMIN") return done(ret, "founder");
      version = u.sessionVersion ?? 0;
    }
    try {
      await db.systemEvent.create({ data: { eventId: `whop:auth:${decision.kind}:${userId}:${Date.now()}`, type: `whop.auth.${decision.kind}`, actorType: "user", actorId: userId, source: "whop", correlationId: userId, payload: JSON.stringify({ kind: decision.kind }), deliveredAt: new Date() } });
    } catch { /* the audit never blocks a sign-in */ }

    /* FLOW A — what this Whop account already bought waits for its owner: claimed now, each paid period credited once */
    try {
      const { claimForUser } = await import("@/lib/server/payments/whop/engine");
      const { prismaWhopStore } = await import("@/lib/server/payments/whop/prisma-store");
      await claimForUser(prismaWhopStore(), userId, sub);
    } catch (e) {
      console.error("[auth/whop] claim deferred:", e instanceof Error ? e.message : e);
    }

    const res = done(ret, decision.kind === "link" ? "linked" : undefined);
    /* a link keeps the current session (and how it was opened); a sign-in carves a fresh one */
    if (decision.kind !== "link") {
      setSessionCookie(res, userId, version, req, "whop");
      try {
        const { ensureVisitorProvisions } = await import("@/lib/server/workspace");
        const { ensureWallet } = await import("@/lib/server/wallet");
        await ensureVisitorProvisions(userId);
        await ensureWallet(userId);
        await mergeAnonLibrary(readAnonId(req), userId);
      } catch (e) {
        console.error("[auth/whop] provisions lagged:", e instanceof Error ? e.message : e);
      }
      clearForeignSessionCookies(res);
    }
    return res;
  } catch (err) {
    console.error("[auth/whop/callback] failed:", err instanceof Error ? err.message : err);
    return done("/", "error");
  }
}
