import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  clearForeignSessionCookies,
  ensureSteadySecret,
  loginAttemptsExceeded,
  mergeAnonLibrary,
  readAnonId,
  setSessionCookie,
  verifyPassword,
} from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { ensureVisitorProvisions } from "@/lib/server/workspace";
import { mailConfigured, mailContext } from "@/lib/server/mail";
import { sendCodeEmail } from "@/lib/server/codes";
import { founderEmailGoogleOnly } from "@/lib/server/admin";

export async function POST(req: NextRequest) {
  try {
    /* the flood-gates: twelve door attempts per quarter hour per IP */
    const gate = await rateLimitShared(`login:${requestIp(req)}`, GATES.auth);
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
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "The passage needs both an email and its secret." },
        { status: 400 }
      );
    }
    if (loginAttemptsExceeded(email)) {
      return NextResponse.json(
        { error: "The door rests a while. Return in a quarter of an hour." },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      // one message for both cases — the email's existence never leaks
      return NextResponse.json(
        { error: "The passage does not open with those words." },
        { status: 401 }
      );
    }

    /* the shared signing key before the passage is carved */
    await ensureSteadySecret();

    /* THE CONFIRMATION LAW — only a confirmed email opens the passage.
       The everyday door itself never asks for a code: email + password
       is (and stays) the whole law of sign-in. A passage carved before
       it was confirmed meets the code door once — a fresh code flies to
       its own inbox the moment the password proves the visitor. */
    if (
      user.provider === "email" &&
      !user.emailVerifiedAt &&
      mailConfigured()
    ) {
      try {
        await sendCodeEmail(email, "email_code", mailContext(req, body));
      } catch (codeErr) {
        console.error("[auth/login] code letter failed:", codeErr);
      }
      return NextResponse.json(
        {
          error:
            "This passage is waiting for its email confirmation — a six-digit code was just sent. Enter it once and the door is yours.",
          code: "email_unverified",
          email,
        },
        { status: 403 }
      );
    }

    const res = NextResponse.json({
      user: {
        email: user.email,
        name: user.name,
        image: user.image ?? null,
        tier: user.tier === "light" ? "light" : "crystalline",
        admin: false /* the founder's console opens only through Google */,
        provider: user.provider,
        emailVerified:
          Boolean(user.emailVerifiedAt) || user.provider === "google",
      },
    });
    res.headers.set("cache-control", "private, no-store");
    setSessionCookie(res, user.id, user.sessionVersion ?? 0, req);
    clearForeignSessionCookies(res);
    /* make sure the passage carries its workspace, ledger and gift —
       also for accounts carved before the provisions existed.
       THE COOKIE NEVER FALLS — the provisions stand BESIDE the signed
       answer, never between it and the keeper: a stumbling hall must
       never strip the session that was already carved (the same law
       the Google callback keeps). */
    try {
      await ensureVisitorProvisions(user.id);
    } catch (provisionErr) {
      console.error("[auth/login] provisions stumbled (the passage stands):", provisionErr);
    }
    /* everything the anonymous cookie kept comes with the visitor */
    try {
      await mergeAnonLibrary(readAnonId(req), user.id);
    } catch (mergeErr) {
      console.error("[auth/login] library merge stumbled (the passage stands):", mergeErr);
    }
    return res;
  } catch (err) {
    console.error("[auth/login] failed:", err);
    return NextResponse.json(
      { error: "The passage could not be opened. Rest, then try again." },
      { status: 500 }
    );
  }
}
