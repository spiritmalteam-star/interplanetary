/* ------------------------------------------------------------------ */
/*  STRIPE FINANCIAL FACTS — refunds, disputes, failed payments.       */
/*                                                                     */
/*  Pure: turns an already signature-verified Stripe event into an     */
/*  immutable fact row (or null when the event is not one we record).  */
/*  Integer minor units only. Nothing here moves a customer balance —  */
/*  whether a refund claws credits back is a founder policy decision   */
/*  (docs/FOUNDER_ACTIONS.md); the facts are recorded so nothing is    */
/*  invisible. Fees are recorded only when the event itself carries    */
/*  them; otherwise null = unavailable (never zero).                   */
/* ------------------------------------------------------------------ */

export type FinancialFactKind = "refund" | "dispute_opened" | "dispute_closed" | "payment_failed";

export interface FinancialFact {
  stripeEventId: string;
  kind: FinancialFactKind;
  stripeObjectId: string;
  chargeId: string | null;
  paymentIntentId: string | null;
  customerId: string | null;
  amountCents: number;
  currency: string;
  status: string | null;
  reason: string | null;
  feeCents: number | null;
  occurredAt: Date;
}

type Obj = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" ? str((v as Obj).id) : null);

export function financialFactFromEvent(event: { id: string; type: string; created?: number; data: { object: unknown } }): FinancialFact | null {
  const o = (event.data?.object ?? {}) as Obj;
  const base = { stripeEventId: event.id, occurredAt: new Date((event.created ?? Math.floor(Date.now() / 1000)) * 1000) };
  switch (event.type) {
    case "charge.refunded": {
      /* amount_refunded is cumulative on the charge; the event id keeps each notification distinct */
      const amount = int(o.amount_refunded);
      const id = str(o.id);
      if (id === null || amount === null) return null;
      return { ...base, kind: "refund", stripeObjectId: id, chargeId: id, paymentIntentId: idOf(o.payment_intent), customerId: idOf(o.customer), amountCents: amount, currency: str(o.currency) ?? "usd", status: str(o.status), reason: null, feeCents: null };
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const id = str(o.id);
      const amount = int(o.amount);
      if (id === null || amount === null) return null;
      return { ...base, kind: event.type.endsWith("created") ? "dispute_opened" : "dispute_closed", stripeObjectId: id, chargeId: idOf(o.charge), paymentIntentId: idOf(o.payment_intent), customerId: null, amountCents: amount, currency: str(o.currency) ?? "usd", status: str(o.status), reason: str(o.reason), feeCents: null };
    }
    case "invoice.payment_failed": {
      const id = str(o.id);
      const amount = int(o.amount_due);
      if (id === null || amount === null) return null;
      return { ...base, kind: "payment_failed", stripeObjectId: id, chargeId: idOf(o.charge), paymentIntentId: idOf(o.payment_intent), customerId: idOf(o.customer), amountCents: amount, currency: str(o.currency) ?? "usd", status: str(o.status), reason: str(o.billing_reason), feeCents: null };
    }
    default:
      return null;
  }
}
