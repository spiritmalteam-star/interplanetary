import { planRefundRecovery } from "../../refund-recovery.ts";
import { creditsOwedForRefund, maxRefundable, parseMinor } from "./money.ts";

/* ------------------------------------------------------------------ */
/*  THE EVENT ENGINE — a verified PayPal event, once. Dedup by event   */
/*  id first; then each supported event is mapped to one idempotent    */
/*  state change. Nothing here trusts a mode, an owner or an           */
/*  entitlement written in the event: owners come from OUR rows, and a */
/*  period's allowance is granted only for a verified billing          */
/*  transaction, once per transaction id. Refunds, reversals and       */
/*  chargebacks never claw credits back by themselves: they open a     */
/*  review row (the founder's own reconciliation) and keep every       */
/*  original ledger entry.                                              */
/* ------------------------------------------------------------------ */

export interface DisputeFact {
  ledgerId: string;
  disputeId: string;
  status: string;
  stage: string;
  reason: string;
  amountMinor: number | null;
  currency: string;
  outcome: string;
  /** "open" while it runs, "won" (seller), "lost" (money went back to the buyer), "closed" (cancelled / no money moved) */
  result: "open" | "won" | "lost" | "closed";
}

/** what a dispute's outcome means for the money (PayPal's outcome codes) */
export function disputeResult(status: string, outcome: string): DisputeFact["result"] {
  if (status !== "RESOLVED") return "open";
  if (["RESOLVED_BUYER_FAVOUR", "RESOLVED_WITH_PAYOUT", "ACCEPTED"].includes(outcome)) return "lost";
  if (["RESOLVED_SELLER_FAVOUR", "DENIED"].includes(outcome)) return "won";
  return "closed";
}

export interface PaypalEventIn { id: string; event_type: string; resource?: Record<string, unknown>; create_time?: string }

export interface LedgerRow { id: string; userId: string | null; amountCents: number; currency: string; coinsCredited: number; status: string; kind: string }
export interface SubRow { id: string; userId: string; status: string; priceMinor: number; currency: string; creditsPerPeriod: number }

export interface PaypalStore {
  recordEvent(e: { eventId: string; eventType: string; resourceId: string | null; payload: unknown }): Promise<"new" | "duplicate">;
  finishEvent(eventId: string, status: "processed" | "ignored" | "failed", note?: string): Promise<void>;
  ledgerByCapture(captureId: string): Promise<LedgerRow | null>;
  setLedgerStatus(id: string, status: string, note: string): Promise<void>;
  refundedSoFar(ledgerId: string): Promise<number>;
  recordRefundFact(r: { providerRefundId: string; ledgerId: string; amountMinor: number; currency: string; origin: "external-or-provider" }): Promise<"new" | "duplicate">;
  proposeCreditReview(r: { key: string; ledgerId: string; captureId: string; userId: string | null; grantedCredits: number; purchaseCents: number; refundedCumulativeCents: number; paidBalance: number; kind: "refund" | "reversal" }): Promise<void>;
  subscription(providerSubId: string): Promise<SubRow | null>;
  updateSubscription(providerSubId: string, patch: { status?: string; cancelAtPeriodEnd?: boolean; currentPeriodEnd?: Date | null }): Promise<void>;
  grantPeriod(subId: string, providerTxnId: string, credits: number): Promise<"granted" | "duplicate">;
  paidBalance(userId: string): Promise<number>;
  /** confirm a one-time order from a verified event: capture=true captures an approved order; false only reads a completed one.
      The provider is asked again and the amount verified — the event body is never trusted for money. */
  confirmOrder?(orderId: string, capture: boolean): Promise<string>;
  /** a dispute / chargeback on one of our purchases: kept on the purchase for the founder (status, stage, outcome) */
  recordDispute?(d: DisputeFact): Promise<void>;
  /** tell the buyer a refund was completed (the store keeps it to one letter per refund id) */
  notifyRefund?(r: { ledgerId: string; refundId: string; amountMinor: number; currency: string }): Promise<void>;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const nested = (o: unknown, ...path: string[]): unknown => path.reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined), o);

/** the capture a refund/reversal refers to: its "up" link, never a field we cannot verify */
function captureOfRefund(resource: Record<string, unknown>): string {
  const links = Array.isArray(resource.links) ? (resource.links as { rel?: string; href?: string }[]) : [];
  const up = links.find((l) => l.rel === "up")?.href ?? "";
  const m = /\/captures\/([A-Za-z0-9_-]+)/.exec(up);
  return m?.[1] ?? "";
}

export async function handleEvent(store: PaypalStore, ev: PaypalEventIn): Promise<"processed" | "ignored" | "duplicate" | "failed"> {
  const r = (ev.resource ?? {}) as Record<string, unknown>;
  const resourceId = str(r.id) || null;
  const seen = await store.recordEvent({ eventId: ev.id, eventType: ev.event_type, resourceId, payload: ev });
  if (seen === "duplicate") return "duplicate";
  try {
    const outcome = await apply(store, ev.event_type, r);
    await store.finishEvent(ev.id, outcome.status, outcome.note);
    return outcome.status;
  } catch (e) {
    await store.finishEvent(ev.id, "failed", e instanceof Error ? e.message.slice(0, 200) : "failed");
    return "failed";
  }
}

async function apply(store: PaypalStore, type: string, r: Record<string, unknown>): Promise<{ status: "processed" | "ignored"; note?: string }> {
  switch (type) {
    case "CHECKOUT.ORDER.APPROVED": {
      /* the buyer approved on PayPal but may never come back to the site (closed tab, lost connection): capture here,
         so an approved payment is never left hanging. A capture that already happened is simply read back. */
      if (!store.confirmOrder) return { status: "ignored", note: "no order confirmation in this store" };
      const state = await store.confirmOrder(str(r.id), true);
      if (state === "error") throw new Error("order confirmation failed; PayPal will retry");
      return { status: "processed", note: `order ${state}` };
    }
    case "PAYMENT.CAPTURE.COMPLETED": {
      /* the money landed (also after a PENDING review cleared): credit it if no other door did yet — once */
      if (!store.confirmOrder) return { status: "processed", note: "capture completed; credited by the verified capture path" };
      const orderId = str(nested(r, "supplementary_data", "related_ids", "order_id"));
      if (!orderId) return { status: "ignored", note: "capture without an order id" };
      const state = await store.confirmOrder(orderId, false);
      if (state === "error") throw new Error("capture confirmation failed; PayPal will retry");
      return { status: "processed", note: `capture ${state}` };
    }
    case "PAYMENT.CAPTURE.PENDING":
      return { status: "processed", note: "pending; nothing credited" };
    case "PAYMENT.CAPTURE.DENIED": {
      const row = await store.ledgerByCapture(str(r.id));
      if (row && row.status !== "captured") await store.setLedgerStatus(row.id, "failed", "capture denied");
      return { status: "processed" };
    }
    case "PAYMENT.CAPTURE.REFUNDED": {
      const captureId = captureOfRefund(r);
      return refundFact(store, captureId, str(r.id), str(nested(r, "amount", "value")), str(nested(r, "amount", "currency_code")));
    }
    case "PAYMENT.CAPTURE.REVERSED": {
      const row = await store.ledgerByCapture(str(r.id));
      if (!row) return { status: "ignored", note: "reversal of a capture we do not hold" };
      await store.setLedgerStatus(row.id, "reversed", "payment reversed — founder review");
      if (row.userId) await store.proposeCreditReview({ key: `paypal:reversal:${str(r.id)}`, ledgerId: row.id, captureId: str(r.id), userId: row.userId, grantedCredits: row.coinsCredited, purchaseCents: row.amountCents, refundedCumulativeCents: row.amountCents, paidBalance: await store.paidBalance(row.userId), kind: "reversal" });
      return { status: "processed" };
    }
    case "BILLING.SUBSCRIPTION.ACTIVATED":
    case "BILLING.SUBSCRIPTION.RE-ACTIVATED":
      await store.updateSubscription(str(r.id), { status: "active" });
      return { status: "processed", note: "active; no allowance until a billing transaction completes" };
    case "BILLING.SUBSCRIPTION.CANCELLED":
      await store.updateSubscription(str(r.id), { status: "cancelled", cancelAtPeriodEnd: false });
      return { status: "processed" };
    case "BILLING.SUBSCRIPTION.SUSPENDED":
    case "BILLING.SUBSCRIPTION.PAYMENT.FAILED":
      await store.updateSubscription(str(r.id), { status: "past_due" });
      return { status: "processed" };
    case "BILLING.SUBSCRIPTION.EXPIRED":
      await store.updateSubscription(str(r.id), { status: "expired" });
      return { status: "processed" };
    case "PAYMENT.SALE.COMPLETED": {
      const subId = str(r.billing_agreement_id);
      const sub = subId ? await store.subscription(subId) : null;
      if (!sub) return { status: "ignored", note: "sale not tied to a subscription we hold" };
      const cur = str(nested(r, "amount", "currency")) || sub.currency;
      const total = parseMinor(str(nested(r, "amount", "total")), cur);
      if (str(r.state) !== "completed" || cur.toUpperCase() !== sub.currency.toUpperCase() || total !== sub.priceMinor) return { status: "ignored", note: "sale does not match the agreed plan snapshot; no allowance" };
      const g = await store.grantPeriod(sub.id, str(r.id), sub.creditsPerPeriod);
      return { status: "processed", note: g === "granted" ? "period allowance granted once" : "already granted for this transaction" };
    }
    case "PAYMENT.SALE.REFUNDED":
      /* a membership charge refunded (by the founder's desk or in PayPal itself): the same fact, the same credit recovery */
      return refundFact(store, str(r.sale_id), str(r.id), str(nested(r, "amount", "total")), str(nested(r, "amount", "currency")));
    case "PAYMENT.SALE.REVERSED": {
      const row = await store.ledgerByCapture(str(r.id));
      if (!row) return { status: "ignored", note: "reversal of a sale we do not hold" };
      await store.setLedgerStatus(row.id, "reversed", "membership charge reversed");
      if (row.userId) await store.proposeCreditReview({ key: `paypal:reversal:${str(r.id)}`, ledgerId: row.id, captureId: str(r.id), userId: row.userId, grantedCredits: row.coinsCredited, purchaseCents: row.amountCents, refundedCumulativeCents: row.amountCents, paidBalance: await store.paidBalance(row.userId), kind: "reversal" });
      return { status: "processed" };
    }
    case "CUSTOMER.DISPUTE.CREATED":
    case "CUSTOMER.DISPUTE.UPDATED":
    case "CUSTOMER.DISPUTE.RESOLVED":
      return dispute(store, r);
    default:
      return { status: "ignored", note: "unsupported event type" };
  }
}

/** one refund fact, whichever PayPal door it came through (capture or sale): recorded once, the ledger status moved, the credits' recovery filed */
async function refundFact(store: PaypalStore, captureId: string, refundId: string, value: string, currency: string): Promise<{ status: "processed" | "ignored"; note?: string }> {
  const row = captureId ? await store.ledgerByCapture(captureId) : null;
  if (!row) return { status: "ignored", note: "refund of a payment we do not hold" };
  const cur = currency || row.currency;
  const amount = parseMinor(value, cur);
  if (amount === null || cur.toUpperCase() !== row.currency.toUpperCase()) throw new Error("refund amount/currency unreadable");
  await store.recordRefundFact({ providerRefundId: refundId, ledgerId: row.id, amountMinor: amount, currency: cur.toUpperCase(), origin: "external-or-provider" });
  /* a refund the founder's desk already recorded comes back here as a "duplicate" fact: the status and the credit recovery still follow,
     both keyed to this refund, so they happen exactly once whichever path arrives first */
  const total = await store.refundedSoFar(row.id);
  await store.setLedgerStatus(row.id, total >= row.amountCents ? "refunded" : "partially_refunded", `refund ${refundId}`);
  if (row.userId && store.notifyRefund) await store.notifyRefund({ ledgerId: row.id, refundId, amountMinor: amount, currency: cur.toUpperCase() });
  if (row.userId) await store.proposeCreditReview({ key: `paypal:refund:${refundId}`, ledgerId: row.id, captureId, userId: row.userId, grantedCredits: row.coinsCredited, purchaseCents: row.amountCents, refundedCumulativeCents: total, paidBalance: await store.paidBalance(row.userId), kind: "refund" });
  return { status: "processed" };
}

/** the same arithmetic the founder sees before approving: what a refund would take back, and what is left to refund */
export function refundPreview(o: { grantedCredits: number; purchaseMinor: number; refundedMinor: number; pendingMinor: number; requestMinor: number; paidBalance: number; alreadyRecovered?: number; alreadyException?: number }) {
  const max = maxRefundable(o.purchaseMinor, o.refundedMinor, o.pendingMinor);
  const allowed = o.requestMinor > 0 && o.requestMinor <= max;
  const cumulative = o.refundedMinor + o.pendingMinor + o.requestMinor;
  const plan = planRefundRecovery({ grantedCredits: o.grantedCredits, purchaseCents: o.purchaseMinor, refundedCumulativeCents: cumulative, alreadyRecoveredCredits: o.alreadyRecovered ?? 0, alreadyExceptionCredits: o.alreadyException ?? 0, paidBalance: o.paidBalance });
  return { allowed, maxRefundableMinor: max, credits: plan, upperBoundCredits: creditsOwedForRefund(o.grantedCredits, o.purchaseMinor, cumulative) };
}

/**
 * DISPUTES AND CHARGEBACKS — a buyer's claim against one of our purchases. While it is open the purchase is marked
 * "disputed" for the founder (nothing is taken from anyone on a claim alone). When PayPal resolves it in the buyer's
 * favour, the money went back: the purchase becomes "reversed" and the same credit recovery as a refund follows, keyed to
 * the dispute so it happens once (and counted together with any refund or reversal of the same payment).
 */
async function dispute(store: PaypalStore, r: Record<string, unknown>): Promise<{ status: "processed" | "ignored"; note?: string }> {
  const txns = Array.isArray(r.disputed_transactions) ? (r.disputed_transactions as Record<string, unknown>[]) : [];
  const captureId = txns.map((t) => str(t.seller_transaction_id)).find(Boolean) ?? "";
  const row = captureId ? await store.ledgerByCapture(captureId) : null;
  if (!row) return { status: "ignored", note: "dispute on a payment we do not hold" };
  const status = str(r.status);
  const outcome = str(nested(r, "dispute_outcome", "outcome_code"));
  const cur = str(nested(r, "dispute_amount", "currency_code")) || row.currency;
  const parsed = parseMinor(str(nested(r, "dispute_amount", "value")), cur);
  const amountMinor = parsed === null ? null : cur.toUpperCase() === row.currency.toUpperCase() ? Math.min(parsed, row.amountCents) : row.amountCents;
  const fact: DisputeFact = {
    ledgerId: row.id,
    disputeId: str(r.dispute_id),
    status,
    stage: str(r.dispute_life_cycle_stage),
    reason: str(r.reason),
    amountMinor,
    currency: cur.toUpperCase(),
    outcome,
    result: disputeResult(status, outcome),
  };
  if (store.recordDispute) await store.recordDispute(fact);
  if (fact.result === "open") {
    if (row.status === "captured") await store.setLedgerStatus(row.id, "disputed", `dispute ${fact.disputeId} ${fact.stage}`);
    return { status: "processed", note: `dispute ${fact.stage || "open"}` };
  }
  if (fact.result === "won" || fact.result === "closed") {
    if (row.status === "disputed") await store.setLedgerStatus(row.id, "captured", `dispute ${fact.disputeId} ${outcome}`);
    return { status: "processed", note: `dispute ${fact.result}` };
  }
  /* lost: the money went back to the buyer */
  await store.setLedgerStatus(row.id, "reversed", `dispute ${fact.disputeId} lost (${outcome})`);
  if (row.userId) {
    const refunded = await store.refundedSoFar(row.id);
    await store.proposeCreditReview({
      key: `paypal:dispute:${fact.disputeId}`,
      ledgerId: row.id,
      captureId,
      userId: row.userId,
      grantedCredits: row.coinsCredited,
      purchaseCents: row.amountCents,
      refundedCumulativeCents: Math.min(row.amountCents, refunded + (amountMinor ?? row.amountCents)),
      paidBalance: await store.paidBalance(row.userId),
      kind: "reversal",
    });
  }
  return { status: "processed", note: `dispute lost (${outcome})` };
}
