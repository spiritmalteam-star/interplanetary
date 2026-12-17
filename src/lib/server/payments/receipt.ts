import { db } from "@/lib/db";
import { mailOrigin, sendLetter } from "@/lib/server/mail";
import { purchaseReceipt, refundNotice, type MailLang } from "@/lib/server/email-templates";
import { displayMoney } from "@/lib/server/payments/paypal/money";
import { ensureWallet } from "@/lib/server/wallet";
import { receiptData, receiptPdf, receiptUrl } from "@/lib/server/payments/receipt-doc";

async function recipient(userId: string | null): Promise<{ email: string; lang: MailLang } | null> {
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, settings: true } });
  if (!user?.email || user.email.startsWith("anon:")) return null;
  return { email: user.email, lang: (user.settings as { language?: string } | null)?.language === "sq" ? "sq" : "en" };
}

/** one receipt per purchase, the PDF attached (Resend's idempotency key makes a repeat a no-op); never blocks the credit */
export async function sendPurchaseReceipt(ledgerId: string): Promise<void> {
  const d = await receiptData(ledgerId);
  const to = d ? await recipient(d.userId) : null;
  if (!d || !to) return;
  /* the balance exactly as the app's own header shows it */
  const wallet = d.userId ? await ensureWallet(d.userId).catch(() => null) : null;
  const origin = mailOrigin();
  const sq = to.lang === "sq";
  const amount = displayMoney(d.amountMinor, d.currency, to.lang);
  const n = d.credits.toLocaleString(sq ? "sq-AL" : "en-US");
  const item = d.kind === "membership"
    ? sq ? `Anëtarësimi ${d.plan || "ReflectMe"} (mujor) — ${n} kredite` : `${d.plan || "ReflectMe"} membership (monthly) — ${n} credits`
    : sq ? `${n} kredite (rimbushje një herë)` : `${n} credits (one-time top-up)`;
  const mail = purchaseReceipt({
    lang: to.lang,
    origin,
    item,
    amount,
    credits: d.credits,
    balance: wallet ? wallet.total : null,
    number: d.number,
    method: d.method,
    at: d.paidAt,
    receiptUrl: await receiptUrl(origin, d.ledgerId),
    renewal: d.kind === "membership" && (await db.paymentLedger.count({ where: { userId: d.userId, kind: "membership", status: { in: ["captured", "refunded", "partially_refunded"] }, createdAt: { lt: d.paidAt }, NOT: { id: d.ledgerId } } })) > 0,
  });
  const pdf = await receiptPdf(d).catch(() => null);
  const out = await sendLetter({
    to: to.email,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    tag: mail.tag,
    idempotencyKey: `receipt:${d.ledgerId}`,
    attachments: pdf ? [{ filename: `ReflectMe-receipt-${d.number}.pdf`, content: Buffer.from(pdf).toString("base64") }] : undefined,
  });
  console.log(JSON.stringify({ kind: "receipt_mail", ledgerId: d.ledgerId, sent: out.sent, reason: out.reason ?? null }));
}

/** tell the buyer a refund was completed (once per PayPal refund id) */
export async function sendRefundNotice(o: { ledgerId: string; refundId: string; amountMinor: number; currency: string; creditsTaken?: number }): Promise<void> {
  const row = await db.paymentLedger.findUnique({ where: { id: o.ledgerId }, select: { userId: true, updatedAt: true, metadata: true, id: true } });
  const to = row ? await recipient(row.userId) : null;
  if (!row || !to) return;
  const { receiptNumber } = await import("@/lib/server/payments/receipt-doc");
  const meta = (row.metadata ?? {}) as { capturedAt?: string };
  const number = receiptNumber(row.id, meta.capturedAt ? new Date(meta.capturedAt) : row.updatedAt);
  const mail = refundNotice({ lang: to.lang, origin: mailOrigin(), amount: displayMoney(o.amountMinor, o.currency, to.lang), number, creditsTaken: o.creditsTaken ?? 0, at: new Date() });
  const out = await sendLetter({ to: to.email, subject: mail.subject, text: mail.text, html: mail.html, tag: mail.tag, idempotencyKey: `refund:${o.refundId}` });
  console.log(JSON.stringify({ kind: "refund_mail", ledgerId: o.ledgerId, sent: out.sent, reason: out.reason ?? null }));
}
