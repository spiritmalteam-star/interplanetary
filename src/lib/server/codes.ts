import { randomInt, scryptSync, randomBytes, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { mailOrigin, sendLetter } from "@/lib/server/mail";
import { hashPassword } from "@/lib/server/access";
import { resetPassword, verifyEmail, type MailLang } from "@/lib/server/email-templates";

/* ------------------------------------------------------------------ */
/*  THE SIX DOORS — six-digit verification codes, honestly kept.       */
/*                                                                     */
/*  The laws (never broken):                                           */
/*   ① SIX DIGITS — crypto.randomInt over 100000..999999, never a      */
/*     predictable counter, never Math.random.                         */
/*   ② ONLY THE ECHO RESTS — the code is stored as a scrypt hash with  */
/*     a fresh random salt (the same law the passwords keep). A stolen */
/*     database can never read a code from it.                         */
/*   ③ TEN MINUTES — every code expires ten minutes after it is        */
/*     written; expired codes are refused and swept.                   */
/*   ④ SINGLE USE — the moment a code verifies, usedAt is set inside   */
/*     the same atomic updateMany that claims it; a raced replay       */
/*     loses (updateMany returns count 0 the second time).             */
/*   ⑤ THE LATEST SPEAKS — issuing a new code marks every older        */
/*     unused code of the same flow used, so only the newest letter    */
/*     can ever open the door.                                         */
/*   ⑥ THE FLOOD-GATES — every send and every verify attempt passes    */
/*     the caller's rate limit too (per email and per IP at the        */
/*     routes); six digits + ten minutes + few attempts is a door       */
/*     brute force cannot cross.                                       */
/*                                                                     */
/*  Two flows ride the same engine (VerificationToken.type):           */
/*     "email_code"    — finalize a registration                       */
/*     "password_code" — prove ownership before a password is reset    */
/* ------------------------------------------------------------------ */

export type CodeFlow = "email_code" | "password_code";

const CODE_TTL_MS = 10 * 60 * 1000; // the ten-minute law

export function makeSixDigitCode(): string {
  return String(randomInt(100000, 1000000));
}

/** the scrypt echo of a code — same scheme the passwords keep */
function hashCode(code: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(code, salt, 64).toString("hex");
  return `s2:${salt}:${hash}`;
}

function codeMatches(code: string, stored: string): boolean {
  try {
    const [scheme, salt, hash] = stored.split(":");
    if (scheme !== "s2" || !salt || !hash) return false;
    const candidate = scryptSync(code, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export interface IssuedCode {
  code: string;
  expiresAt: Date;
}

/**
 * Write a fresh code for (email, flow). Every older unused code of the
 * same flow is retired first — only the newest letter may speak. The
 * raw code is returned ONLY to the caller, which sends it by letter;
 * it is never logged and never leaves the server otherwise.
 */
export async function issueCode(email: string, flow: CodeFlow): Promise<IssuedCode> {
  const code = makeSixDigitCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await db.$transaction([
    /* the older voices fall silent */
    db.verificationToken.updateMany({
      where: { identifier: email, type: flow, usedAt: null },
      data: { usedAt: new Date() },
    }),
    db.verificationToken.create({
      data: { identifier: email, tokenHash: hashCode(code), type: flow, expiresAt },
    }),
  ]);
  return { code, expiresAt };
}

export type VerifyOutcome =
  | { ok: true; tokenId: string }
  | { ok: false; reason: "missing" | "expired" | "wrong" };

/**
 * Attempt to verify (email, flow, code). On success the code is claimed
 * (usedAt set) atomically — a second attempt with the same code loses
 * the race and is refused. The comparison is timing-safe.
 */
export async function verifyCode(
  email: string,
  flow: CodeFlow,
  code: string
): Promise<VerifyOutcome> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return { ok: false, reason: "wrong" };

  const token = await db.verificationToken.findFirst({
    where: {
      identifier: email,
      type: flow,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!token) {
    /* an unused token may still exist but be expired — sweep it so the
       letter's failure is visible in the data, then report honestly */
    await db.verificationToken.updateMany({
      where: { identifier: email, type: flow, usedAt: null, expiresAt: { lte: new Date() } },
      data: { usedAt: new Date() },
    });
    return { ok: false, reason: "expired" };
  }
  if (!codeMatches(clean, token.tokenHash)) return { ok: false, reason: "wrong" };

  /* THE CLAIM — one atomic stroke: only the first claimant wins */
  const claimed = await db.verificationToken.updateMany({
    where: { id: token.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return { ok: false, reason: "wrong" };
  return { ok: true, tokenId: token.id };
}

/** the code is right and alive — checked WITHOUT spending it (the reset's first step; the second step spends it) */
export async function checkCode(email: string, flow: CodeFlow, code: string): Promise<VerifyOutcome> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return { ok: false, reason: "wrong" };
  const token = await db.verificationToken.findFirst({
    where: { identifier: email, type: flow, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!token) return { ok: false, reason: "expired" };
  if (!codeMatches(clean, token.tokenHash)) return { ok: false, reason: "wrong" };
  return { ok: true, tokenId: token.id };
}

export interface CodeMailOptions {
  /** the visitor's language (en / sq written by hand; others read English) */
  lang?: MailLang;
  /** the public origin for the letter's buttons */
  origin?: string;
}

/**
 * Issue + send in one honest breath. Returns whether the letter flew.
 * The confirmation letter carries the code AND a one-tap button (a 24-hour verify_email key, answered by the scanner-safe
 * confirm room at /?verify=…); the reset letter carries the code AND a button that opens the reset room with the code in hand.
 */
export async function sendCodeEmail(
  email: string,
  flow: CodeFlow,
  opts: CodeMailOptions = {}
): Promise<{ issued: boolean; sent: boolean; reason?: string }> {
  const { code } = await issueCode(email, flow);
  const lang = opts.lang ?? "en";
  const origin = mailOrigin(opts.origin);
  let mail;
  if (flow === "email_code") {
    let link: string | undefined;
    try {
      const raw = randomBytes(32).toString("base64url");
      await db.verificationToken.create({
        data: { identifier: email, tokenHash: hashPassword(raw), type: "verify_email", expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
      });
      link = `${origin}/?verify=${raw}`;
    } catch (err) {
      console.error("[codes] the one-tap key could not be kept (the code still works):", err);
    }
    mail = verifyEmail({ lang, origin, code, link });
  } else {
    mail = resetPassword({ lang, origin, code, link: `${origin}/?resetcode=${code}&email=${encodeURIComponent(email)}` });
  }
  const outcome = await sendLetter({ to: email, ...mail });
  return { issued: true, sent: outcome.sent, reason: outcome.reason };
}
