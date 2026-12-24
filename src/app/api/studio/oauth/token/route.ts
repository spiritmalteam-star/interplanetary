import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { NO_STORE, disabled, oauthError, studioEnabled, studioKey, studioRole, studioUserFor } from "@/lib/server/studio/server";
import { TTL, mint, pkceOk, read } from "@/lib/server/studio/tokens";
import { rateLimit } from "@/lib/server/rate-limit";

/* POST /api/studio/oauth/token — the code (with its PKCE verifier) or a refresh pass, for a 1-hour access pass.
   Every grant re-reads the user row: a changed session version or a lost role ends the connection. */
export const dynamic = "force-dynamic";

async function body(req: NextRequest): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const j = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v ?? "")]));
  }
  const f = await req.formData().catch(() => null);
  return f ? Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)])) : {};
}

async function issue(uid: string, v: number, c: string) {
  const key = await studioKey();
  return NextResponse.json(
    { access_token: mint(key, "access", { uid, v, c }), token_type: "Bearer", expires_in: TTL.access / 1000, refresh_token: mint(key, "refresh", { uid, v, c }), scope: "studio" },
    { headers: NO_STORE }
  );
}

export async function POST(req: NextRequest) {
  if (!studioEnabled()) return disabled();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (!rateLimit(`studio-token:${ip}`, { limit: 60, windowMs: 600_000 }).ok) return oauthError("too_many_requests", 429);
  const b = await body(req);
  const key = await studioKey();
  if (b.grant_type === "authorization_code") {
    const code = read<{ uid?: string; v?: number; c?: string; r?: string; ch?: string }>(key, "code", b.code);
    if (!code?.uid) return oauthError("invalid_grant");
    if (b.client_id && b.client_id !== code.c) return oauthError("invalid_grant", 400, "client mismatch");
    if (b.redirect_uri && b.redirect_uri !== code.r) return oauthError("invalid_grant", 400, "redirect mismatch");
    if (!pkceOk(b.code_verifier, code.ch)) return oauthError("invalid_grant", 400, "PKCE verification failed");
    const u = await db.user.findUnique({ where: { id: code.uid }, select: { email: true, role: true, googleSub: true, sessionVersion: true } }).catch(() => null);
    if (!u || (u.sessionVersion ?? 0) !== code.v || !studioRole(u)) return oauthError("invalid_grant");
    return issue(code.uid, code.v ?? 0, code.c ?? "");
  }
  if (b.grant_type === "refresh_token") {
    const u = await studioUserFor(b.refresh_token, "refresh");
    const r = read<{ c?: string }>(key, "refresh", b.refresh_token);
    if (!u || !r) return oauthError("invalid_grant");
    return issue(u.id, u.sessionVersion, r.c ?? "");
  }
  return oauthError("unsupported_grant_type");
}
