import { NextRequest, NextResponse } from "next/server";
import { mailContext, sendLetter } from "@/lib/server/mail";
import { passwordChanged } from "@/lib/server/email-templates";
import { db } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { verifyCode } from "@/lib/server/codes";
import { founderEmailGoogleOnly } from "@/lib/server/admin";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ------------------------------------------------------------------ */
/*  POST /api/auth/reset-password — the new secret, behind six doors.  */
/*                                                                     */
/*  Body: { email, code, password }                                    */
/*  The six-digit code is claimed (single-use, ten-minute life) and    */
/*  the new password is hashed and set in the SAME atomic stroke —     */
/*  a code that opened this door can never open another.               */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const gate = await rateLimitShared(`reset:${requestIp(req)}`, { limit: 8, windowMs: 15 * 60 * 1000 });
    if (!gate.ok) {
      return NextResponse.json(
        { error: "The doors rest a while. Return in a little." },
        { status: 429, headers: { "retry-after": String(gate.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    /* the founder signs in through Google alone (founder, 2026-12-13) */
    if (founderEmailGoogleOnly(email))
      return NextResponse.json({ error: "This account signs in with Google only.", code: "google_only" }, { status: 403 });
    const code = typeof body?.code === "string" ? body.code : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!EMAIL_RE.test(email) || !code) {
      return NextResponse.json(
        { error: "The email and its six-digit code are both needed." },
        { status: 400 }
      );
    }
    if (password.length < 8 || password.length > 200) {
      return NextResponse.json(
        { error: "A passage needs at least 8 characters to hold its door." },
        { status: 400 }
      );
    }

    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.provider !== "email" || !user.passwordHash) {
      return NextResponse.json(
        { error: "The code does not open this door." },
        { status: 400 }
      );
    }

    const outcome = await verifyCode(email, "password_code", code);
    if (!outcome.ok) {
      return NextResponse.json(
        {
          error:
            outcome.reason === "expired"
              ? "The code has rested past its ten minutes. Ask for a fresh one."
              : "That code does not open this door. Read the newest letter again.",
        },
        { status: 400 }
      );
    }

    /* the code is claimed — the new secret is set, and the passage is
       confirmed in the same breath (a proven inbox is a verified one) */
    const updated = await db.user.update({
      where: { id: user.id },
      select: { id: true, sessionVersion: true },
      data: {
        passwordHash: hashPassword(password),
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        /* every session signed before this moment closes (all devices sign in again) */
        sessionVersion: { increment: 1 },
      },
    });
    /* the security notice, as every careful house sends */
    void sendLetter({ to: user.email, ...passwordChanged(mailContext(req, body)) }).catch(() => undefined);

    /* LIKE EVERY SITE (founder, 2026-12-16): the right code and a new password sign the visitor in at once — every other
       device was signed out by the version step above; this one is signed with the new version */
    const res = NextResponse.json({ reset: true, signedIn: true, message: "Your password is updated and you're signed in." });
    res.headers.set("cache-control", "private, no-store");
    setSessionCookie(res, updated.id, updated.sessionVersion, req, "email");
    return res;
  } catch (err) {
    console.error("[auth/reset-password] failed:", err);
    return NextResponse.json(
      { error: "The new secret could not be set. Rest, then try again." },
      { status: 500 }
    );
  }
}
