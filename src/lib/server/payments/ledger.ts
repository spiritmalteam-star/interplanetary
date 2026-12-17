import { db } from "@/lib/db";
import { createPaypalOrder, paypalWorld } from "@/lib/server/payments/providers/paypal";
import { createCardCheckout } from "@/lib/server/payments/providers/card";
import { confirmPurchase } from "@/lib/server/payments/confirm";

/* ------------------------------------------------------------------ */
/*  THE ONE LEDGER — every purchase (membership or coins) is one row   */
/*  in PaymentLedger, whichever provider carried it. Confirmation and  */
/*  crediting live in payments/confirm.ts: the row is claimed in the   */
/*  same transaction as the credit, so nothing is ever credited twice. */
/* ------------------------------------------------------------------ */

function localRef(): string {
  return `me${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export interface CheckoutEntryInput {
  visitorId: string;
  userId: string;
  provider: "paypal" | "card";
  kind: "membership" | "coins";
  sku: string;
  amountCents: number;
  currency: string;
  coinsCredited: number;
  planId: string | null;
  label: string;
  origin: string;
  /** the buyer's recorded consent to immediate delivery and the refund terms */
  consent?: { at: string; terms: string } | null;
}

export interface CheckoutIntent {
  redirectUrl: string;
  row: {
    id: string;
    providerRef: string;
    provider: string;
    status: string;
  };
}

export async function createCheckoutEntry(
  input: CheckoutEntryInput
): Promise<CheckoutIntent> {
  const ref = localRef();

  if (input.provider === "paypal") {
    const order = await createPaypalOrder({
      amountCents: input.amountCents,
      currency: input.currency,
      label: input.label,
      sku: input.sku,
      localRef: ref,
      /* PayPal adds ?token=<order id>&PayerID=… itself; a "{order_id}" placeholder made PayPal refuse the order (400, 2026-12-16) */
      returnUrl: `${input.origin}/?purse=paypal`,
      cancelUrl: `${input.origin}/?purse=cancelled`,
    });
    if (!order.ok || !order.orderId || !order.approveUrl) {
      throw new Error(order.error ?? "the paypal order could not be opened");
    }
    const row = await db.paymentLedger.create({
      data: {
        visitorId: input.visitorId,
        userId: input.userId,
        provider: "paypal",
        providerRef: order.orderId,
        kind: input.kind,
        sku: input.sku,
        amountCents: input.amountCents,
        currency: input.currency.toUpperCase(),
        coinsCredited: input.coinsCredited,
        planId: input.planId,
        status: "created",
        /* the world it was paid in: a sandbox order is never confirmed against the live API, nor the reverse */
        metadata: { localRef: ref, label: input.label, world: paypalWorld(), ...(input.consent ? { consent: input.consent } : {}) },
      },
    });
    return {
      redirectUrl: order.approveUrl,
      row: { id: row.id, providerRef: row.providerRef, provider: row.provider, status: row.status },
    };
  }

  /* the card rides Stripe's own hosted page */
  const checkout = await createCardCheckout({
    amountCents: input.amountCents,
    currency: input.currency,
    label: input.label,
    sku: input.sku,
    kind: input.kind,
    planId: input.planId,
    localRef: ref,
    origin: input.origin,
  });
  if (!checkout.ok || !checkout.sessionId || !checkout.url) {
    throw new Error(checkout.error ?? "the card checkout could not be opened");
  }
  const row = await db.paymentLedger.create({
    data: {
      visitorId: input.visitorId,
      userId: input.userId,
      provider: "card",
      providerRef: checkout.sessionId,
      kind: input.kind,
      sku: input.sku,
      amountCents: input.amountCents,
      currency: input.currency.toUpperCase(),
      coinsCredited: input.coinsCredited,
      planId: input.planId,
      status: "created",
      metadata: { localRef: ref, label: input.label },
    },
  });
  return {
    redirectUrl: checkout.url,
    row: { id: row.id, providerRef: row.providerRef, provider: row.provider, status: row.status },
  };
}

/** PayPal's return carries an approved order — remember it before the
    capture, so an interrupted capture is never lost. */
export async function markApproved(ref: string): Promise<void> {
  try {
    await db.paymentLedger.updateMany({
      where: { providerRef: ref, status: "created" },
      data: { status: "approved" },
    });
  } catch {
    /* the mark is a courtesy — the capture itself is the law */
  }
}

export type CaptureReason =
  | "unknown"
  | "forbidden"
  | "provider_error"
  | "pending" // not paid (yet): not approved, declined or abandoned — nothing was taken
  | "pending_review" // PayPal took the payment and holds it for review: credits arrive by themselves when it clears
  | "mismatch" // the amount that landed differs from the price: held for the founder, never credited blindly
  | "closed"; // refunded, reversed or failed earlier

export interface CaptureOutcome {
  ok: boolean;
  already?: boolean;
  coinsCredited?: number;
  planId?: string | null;
  walletTotal?: number;
  amountMinor?: number;
  currency?: string;
  row?: { id: string; status: string };
  reason?: CaptureReason;
}

/** The buyer's return: the owner is checked here, then the one confirmation path (payments/confirm.ts) asks the provider,
    verifies the money and credits exactly once. A repeat answers already:true and touches nothing. */
export async function captureEntry(ref: string, userId: string): Promise<CaptureOutcome> {
  const row = await db.paymentLedger.findFirst({
    where: { OR: [{ providerRef: ref }, { id: ref }] },
    select: { id: true, userId: true },
  });
  if (!row) return { ok: false, reason: "unknown" };
  if (row.userId && row.userId !== userId) return { ok: false, reason: "forbidden" };
  const out = await confirmPurchase(row.id, "return", true);
  switch (out.state) {
    case "credited":
    case "already":
      return {
        ok: true,
        already: out.state === "already",
        coinsCredited: out.coins,
        planId: out.planId,
        walletTotal: out.walletTotal,
        amountMinor: out.amountMinor,
        currency: out.currency,
        row: { id: out.ledgerId, status: "captured" },
      };
    case "pending":
      return { ok: false, reason: "pending_review" };
    case "not_paid":
      return { ok: false, reason: "pending" };
    case "mismatch":
      return { ok: false, reason: "mismatch" };
    case "closed":
      return { ok: false, reason: "closed" };
    default:
      return { ok: false, reason: "provider_error" };
  }
}
