import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { ensureSteadySecret } from "@/lib/server/access";
import { receiptNumber, type ReceiptData } from "@/lib/server/payments/receipt-pdf";
export { receiptNumber, receiptPdf, type ReceiptData } from "@/lib/server/payments/receipt-pdf";

/* ------------------------------------------------------------------ */
/*  THE RECEIPT — one PDF per purchase, like every serious paid app:   */
/*  seller, buyer, receipt number, date, item, amount paid, payment   */
/*  method, credits added, refunds against it, and the reference.     */
/*  Opened from the receipt email (a signed link that needs no sign-  */
/*  in) or from Purchases in the profile (the owner's session).       */
/* ------------------------------------------------------------------ */


export async function receiptToken(ledgerId: string): Promise<string> {
  await ensureSteadySecret();
  return createHmac("sha256", `${process.env.AUTH_SECRET ?? ""}:receipt`).update(ledgerId).digest("hex").slice(0, 32);
}

export async function receiptTokenOk(ledgerId: string, token: string): Promise<boolean> {
  const want = Buffer.from(await receiptToken(ledgerId));
  const got = Buffer.from(String(token));
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function receiptUrl(origin: string, ledgerId: string): Promise<string> {
  return `${origin}/api/payments/receipt/${encodeURIComponent(ledgerId)}?t=${await receiptToken(ledgerId)}`;
}

/* the receipt's data, read only from the purchase's own row: the amount and credits are exactly what the buyer paid and got */
export async function receiptData(ledgerId: string): Promise<(ReceiptData & { userId: string | null }) | null> {
  const row = await db.paymentLedger.findUnique({ where: { id: ledgerId } });
  if (!row || !["captured", "refunded", "partially_refunded", "disputed", "reversed"].includes(row.status)) return null;
  const meta = (row.metadata ?? {}) as { capturedAt?: string; captureId?: string; label?: string; saleId?: string };
  const paidAt = meta.capturedAt ? new Date(meta.capturedAt) : row.updatedAt;
  const user = row.userId ? await db.user.findUnique({ where: { id: row.userId }, select: { email: true, name: true } }) : null;
  let refunded = 0;
  try {
    const rf = await (db as unknown as { paypalRefund: { findMany(a: unknown): Promise<{ amountMinor: number }[]> } }).paypalRefund.findMany({ where: { ledgerId, status: "completed" }, select: { amountMinor: true } });
    refunded = rf.reduce((a, r) => a + r.amountMinor, 0);
  } catch { /* the refund table may not exist before PayPal is activated */ }
  const n = row.coinsCredited.toLocaleString("en-US");
  /* the plan's own name, as the app shows it (Explorer, Expansion, Infinite Explorer) */
  const { PROPOSED_PLANS } = await import("@/lib/server/payments/paypal/subscriptions");
  const plan = PROPOSED_PLANS.find((p) => p.key === row.planId)?.label ?? (row.planId ? row.planId.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "");
  return {
    userId: row.userId,
    kind: row.kind,
    number: receiptNumber(row.id, paidAt),
    ledgerId: row.id,
    paidAt,
    buyer: [user?.name, user?.email].filter(Boolean).join(" · ") || "—",
    item: row.kind === "membership" ? `${plan || "ReflectMe"} membership (monthly) — ${n} credits` : `${n} credits (one-time top-up)`,
    plan,
    amountMinor: row.amountCents,
    currency: row.currency,
    credits: row.coinsCredited,
    method: row.provider === "paypal" ? "PayPal" : "Card",
    providerRef: meta.captureId ?? meta.saleId ?? row.providerRef,
    refundedMinor: refunded,
    status: row.status === "refunded" ? "Refunded" : row.status === "partially_refunded" ? "Paid · partly refunded" : row.status === "reversed" ? "Reversed" : row.status === "disputed" ? "Paid · under dispute" : "Paid",
  };
}

