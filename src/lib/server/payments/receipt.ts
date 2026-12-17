import { db } from "@/lib/db";
import { mailOrigin, sendLetter } from "@/lib/server/mail";
import { purchaseReceipt, type MailLang } from "@/lib/server/email-templates";
import { formatMinor } from "@/lib/server/payments/paypal/money";

/** one receipt per purchase (the Resend idempotency key makes a repeat a no-op); best effort, never blocks the credit */
export async function sendPurchaseReceipt(ledgerId: string): Promise<void> {
  const row = await db.paymentLedger.findUnique({ where: { id: ledgerId } });
  if (!row?.userId || row.status !== "captured") return;
  const user = await db.user.findUnique({ where: { id: row.userId }, select: { email: true, settings: true } });
  if (!user?.email || user.email.startsWith("anon:")) return;
  const lang: MailLang = (user.settings as { language?: string } | null)?.language === "sq" ? "sq" : "en";
  const wallet = await db.userWallet.findUnique({ where: { userId: row.userId } });
  const meta = (row.metadata ?? {}) as { label?: string; capturedAt?: string };
  const n = row.coinsCredited.toLocaleString(lang === "sq" ? "sq-AL" : "en-US");
  const item = row.kind === "membership" ? (meta.label ?? "Membership") : lang === "sq" ? `${n} kredite` : `${n} credits`;
  const mail = purchaseReceipt({
    lang,
    origin: mailOrigin(),
    item,
    amount: `${formatMinor(row.amountCents, row.currency)} ${row.currency}`,
    credits: row.coinsCredited,
    balance: wallet ? wallet.freeCreditsRemaining + wallet.paidCreditsRemaining : null,
    reference: row.id,
    at: meta.capturedAt ? new Date(meta.capturedAt) : new Date(),
  });
  const out = await sendLetter({ to: user.email, subject: mail.subject, text: mail.text, html: mail.html, tag: mail.tag, idempotencyKey: `receipt:${row.id}` });
  if (!out.sent) console.info(`[receipt] ${row.id} not sent: ${out.reason ?? "unknown"}`);
}
