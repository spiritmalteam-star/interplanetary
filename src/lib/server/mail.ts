/* ------------------------------------------------------------------ */
/*  THE MESSENGER — transactional email, honestly gated.               */
/*                                                                     */
/*  When RESEND_API_KEY rests in the vault, letters fly through        */
/*  Resend's HTTP sky (no SDK, one fetch). When it does not, the       */
/*  letter is written to the server log instead and the messenger      */
/*  says so — nothing pretends to have flown. Credentials never        */
/*  appear in the browser and never in a log line.                     */
/*                                                                     */
/*  Required env (only when email is wanted):                          */
/*    RESEND_API_KEY  — resend.com → API Keys                          */
/*    MAIL_FROM       — "ReflectMe <no-reply@reflectme.space>" (a      */
/*                      domain verified in Resend)                     */
/*    MAIL_REPLY_TO   — optional: where replies go (support inbox)      */
/*    APP_URL         — public origin for the links (defaults to the   */
/*                      request origin passed by the caller)           */
/* ------------------------------------------------------------------ */

import { mailLang, plainLetter, type MailLang } from "@/lib/server/email-templates";

export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export interface Letter {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** the letter's kind (verify_email, reset_password, welcome…) — a Resend tag, for the delivery logs */
  tag?: string;
  /** the same key never sends twice (Resend keeps it 24 h) — e.g. "welcome:<userId>" */
  idempotencyKey?: string;
  /** files riding with the letter (a receipt PDF): base64 content */
  attachments?: { filename: string; content: string }[];
}

/** the house's public address for links in letters: APP_URL, else the request's own origin */
export function mailOrigin(reqOrigin?: string): string {
  const raw = process.env.APP_URL || reqOrigin || "https://reflectme.space";
  return raw.replace(/\/+$/, "");
}

const FROM_DEFAULT = "ReflectMe <onboarding@resend.dev>";

export async function sendLetter(letter: Letter): Promise<{ sent: boolean; reason?: string; id?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  /* a Whop-made account carries a mailbox that never exists (…@whop.reflectme.invalid): no letter is ever sent there */
  if (/\.invalid$/i.test(letter.to.trim())) return { sent: false, reason: "no_mailbox" };
  if (!apiKey) {
    /* honest fallback: only the subject rests in the log (never the code or link) */
    console.info(`[mail] RESEND_API_KEY not set — "${letter.subject}" to ${letter.to.replace(/^(.).*@/, "$1…@")} was not sent.`);
    return { sent: false, reason: "mail_not_configured" };
  }
  const body = JSON.stringify({
    from: process.env.MAIL_FROM || FROM_DEFAULT,
    to: [letter.to],
    subject: letter.subject,
    text: letter.text,
    html: letter.html,
    ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}),
    ...(letter.attachments?.length ? { attachments: letter.attachments } : {}),
    ...(letter.tag ? { tags: [{ name: "kind", value: letter.tag.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 256) }] } : {}),
  });
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  if (letter.idempotencyKey) headers["Idempotency-Key"] = letter.idempotencyKey.slice(0, 256);
  /* one quiet retry when the provider is busy (429) or stumbles (5xx) */
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers, body, signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        return { sent: true, id: data.id };
      }
      const detail = await res.text().catch(() => "");
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      console.error("[mail] resend refused:", res.status, detail.slice(0, 300));
      return { sent: false, reason: res.status === 403 ? "sender_not_verified" : "provider_refused" };
    } catch (err) {
      if (attempt === 0) continue;
      console.error("[mail] send failed:", err instanceof Error ? err.message : err);
      return { sent: false, reason: "send_failed" };
    }
  }
  return { sent: false, reason: "send_failed" };
}

/** The older link letters (email change, verify link, password link) in the house's professional layout. */
export function envelope(bodyText: string, ctaUrl?: string, ctaLabel?: string, title = "ReflectMe"): { text: string; html: string } {
  const origin = ctaUrl ? (() => { try { return new URL(ctaUrl).origin; } catch { return mailOrigin(); } })() : mailOrigin();
  const m = plainLetter({ origin, title, body: bodyText, button: ctaUrl ? { href: ctaUrl, label: ctaLabel ?? "Open" } : undefined });
  return { text: m.text, html: m.html };
}

/** the letter's language and public origin, from the request (body.language first, then the browser's languages) */
export function mailContext(req: { headers: { get(n: string): string | null }; nextUrl: { origin: string } }, body?: unknown): { lang: MailLang; origin: string } {
  const raw = body && typeof body === "object" ? (body as { language?: unknown }).language : undefined;
  return { lang: mailLang(raw, req.headers.get("accept-language")), origin: mailOrigin(req.nextUrl.origin) };
}
