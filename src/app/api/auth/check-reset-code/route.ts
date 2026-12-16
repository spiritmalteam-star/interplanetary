import { NextRequest, NextResponse } from "next/server";
import { requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { checkCode } from "@/lib/server/codes";
import { founderEmailGoogleOnly } from "@/lib/server/admin";

/* ------------------------------------------------------------------ */
/*  POST /api/auth/check-reset-code — step one of "forgot password",   */
/*  as every site does it: is this six-digit code right? (founder,     */
/*  2026-12-16). The code is NOT spent here; the next step (new        */
/*  password) spends it. Guarded per IP and per email.                 */
/*  Body: { email, code } → { ok: true } | { error }                    */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown; code?: unknown } | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const code = typeof body?.code === "string" ? body.code : "";
    const ip = await rateLimitShared(`reset-check:${requestIp(req)}`, { limit: 10, windowMs: 15 * 60 * 1000 });
    const per = await rateLimitShared(`reset-check:${email}`, { limit: 6, windowMs: 15 * 60 * 1000 });
    if (!ip.ok || !per.ok) return NextResponse.json({ error: "Too many tries. Wait a few minutes, then ask for a fresh code." }, { status: 429 });
    if (founderEmailGoogleOnly(email))
      return NextResponse.json({ error: "This account signs in with Google only.", code: "google_only" }, { status: 403 });
    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(code.replace(/\D/g, "")))
      return NextResponse.json({ error: "Enter the six-digit code from the email." }, { status: 400 });
    const r = await checkCode(email, "password_code", code);
    if (!r.ok)
      return NextResponse.json(
        { error: r.reason === "expired" ? "This code has expired. Ask for a fresh one." : "That code isn't right. Check the newest email." },
        { status: 400 }
      );
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[auth/check-reset-code] failed:", err);
    return NextResponse.json({ error: "The code could not be checked. Try again." }, { status: 500 });
  }
}
