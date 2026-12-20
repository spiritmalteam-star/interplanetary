import { after } from "next/server";
import { db } from "@/lib/db";
import { ensureWallet } from "@/lib/server/wallet";
import { capturePaypalOrder, paypalWorld, readPaypalOrder, type PaypalCapture } from "@/lib/server/payments/providers/paypal";
import { verifyCardSession } from "@/lib/server/payments/providers/card";
import { sendPurchaseReceipt } from "@/lib/server/payments/receipt";

/* ------------------------------------------------------------------ */
/*  CONFIRMING A PURCHASE — money in, credits out, exactly once.       */
/*                                                                     */
/*  Three doors reach this file: the buyer's return from PayPal, the   */
/*  PayPal webhook, and the self-healing sweep. Whichever arrives      */
/*  first credits; the others find the row already captured.           */
/*                                                                     */
/*  - The provider is asked for the truth every time (never the        */
/*    browser, never the event body).                                  */
/*  - The amount AND currency that landed must equal what was asked.   */
/*  - The ledger row is claimed with a conditional update inside the   */
/*    same transaction as the wallet credit: Postgres's row lock makes */
/*    a second, racing confirmation see "already captured" and credit  */
/*    nothing. No double credit, no lost credit.                       */
/*  - A paid purchase is never refused for an internal reason (the     */
/*    house's deposit well): the buyer paid, so the credits land.      */
/* ------------------------------------------------------------------ */

/** statuses from which a row may still become "captured" */
const OPEN = ["created", "approved", "pending"];

export type ConfirmState =
  | "credited" // money verified, credits landed now
  | "already" // credited before (a repeat, a race, the webhook after the return)
  | "pending" // PayPal holds the money for review; credits arrive when it clears
  | "not_paid" // not approved / declined / abandoned: nothing was taken
  | "mismatch" // the money that landed is not the money asked for: held for the founder, never credited automatically
  | "closed" // refunded, reversed or failed earlier
  | "error"; // the provider did not answer: nothing changed, try again

export interface ConfirmResult {
  state: ConfirmState;
  coins: number;
  amountMinor: number;
  currency: string;
  planId: string | null;
  walletTotal?: number;
  ledgerId: string;
}

type Row = {
  id: string;
  userId: string | null;
  provider: string;
  providerRef: string;
  kind: string;
  sku: string;
  amountCents: number;
  currency: string;
  coinsCredited: number;
  planId: string | null;
  status: string;
  metadata: unknown;
};

/**
 * THE PAYMENTS AUDIT TRAIL — every money decision outside the webhook (whose events are kept whole in PaypalEvent) is
 * written as one SystemEvent row: what happened, to which purchase, by which door, when. Never a secret, never blocking.
 */
export async function audit(kind: string, row: { id: string; userId: string | null; amountCents?: number; currency?: string; sku?: string }, extra: Record<string, unknown> = {}): Promise<void> {
  try {
    await db.systemEvent.create({
      data: {
        eventId: `payaudit:${kind}:${row.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        type: `payment.${kind}`,
        actorType: "system",
        actorId: row.userId,
        source: "payments",
        correlationId: row.id,
        payload: JSON.stringify({ ledgerId: row.id, amountMinor: row.amountCents ?? null, currency: row.currency ?? null, sku: row.sku ?? null, ...extra }).slice(0, 4000),
        deliveredAt: new Date(),
      },
    });
  } catch (err) {
    console.error("[payments/audit]", kind, err instanceof Error ? err.message : err);
  }
}

const meta = (r: Row) => ((r.metadata && typeof r.metadata === "object" ? r.metadata : {}) as Record<string, unknown>);

async function note(id: string, status: string | null, extra: Record<string, unknown>) {
  try {
    const row = await db.paymentLedger.findUnique({ where: { id } });
    if (!row) return;
    await db.paymentLedger.update({
      where: { id },
      data: { ...(status ? { status } : {}), metadata: { ...meta(row as Row), ...extra } as object },
    });
  } catch (err) {
    console.error("[payments/confirm] note failed:", err instanceof Error ? err.message : err);
  }
}

/** the one place credits are added for a purchase — atomic, once */
async function creditOnce(row: Row, captureId: string | null, by: string): Promise<{ credited: boolean; total?: number }> {
  if (!row.userId) throw new Error("a purchase without an owner");
  const userId = row.userId;
  await ensureWallet(userId);
  const coins = Math.max(0, Math.floor(row.coinsCredited));
  const plan = row.kind === "membership" ? ((row.planId as string | null) ?? "SEEKER") : null;
  const result = await db.$transaction(async (tx) => {
    const claim = await tx.paymentLedger.updateMany({
      where: { id: row.id, status: { in: OPEN } },
      data: {
        status: "captured",
        metadata: { ...meta(row), capturedAt: new Date().toISOString(), confirmedBy: by, ...(captureId ? { captureId } : {}) } as object,
      },
    });
    if (claim.count === 0) return { credited: false as const };
    const wallet = await tx.userWallet.update({
      where: { userId },
      data: { paidCreditsRemaining: { increment: coins }, ...(plan ? { planTier: plan } : {}) },
    });
    await tx.creditLedger.create({
      data: {
        userId,
        actionType: row.kind === "membership" ? "SUBSCRIPTION_GRANT" : "TOPUP_PURCHASE",
        creditsDeducted: coins,
        metadata: {
          description: row.kind === "membership" ? "Membership credits" : "Credits purchased",
          referenceId: `ledger:${row.id}`,
          ledgerId: row.id,
          amountMinor: row.amountCents,
          currency: row.currency,
        },
      },
    });
    /* the house's own bookkeeping of credits issued (never a reason to refuse a paid purchase) */
    if (coins > 0) {
      await tx.depositLedger.create({
        data: { direction: "out", amount: coins, reference: `ledger:${row.id}`, userId, note: `purchase · ${row.sku}`.slice(0, 300) },
      });
    }
    return { credited: true as const, total: wallet.freeCreditsRemaining + wallet.paidCreditsRemaining };
  });
  /* the balance as the app's own header shows it */
  if (result.credited) {
    const snap = await ensureWallet(userId).catch(() => null);
    if (snap) result.total = snap.total;
  }
  if (result.credited && captureId) {
    /* lets a later refund / reversal event find this purchase (the table may be missing before PayPal is activated) */
    try {
      await (db as unknown as { paypalCapture: { upsert(a: unknown): Promise<unknown> } }).paypalCapture.upsert({
        where: { captureId },
        create: { captureId, ledgerId: row.id },
        update: {},
      });
    } catch { /* never blocks a verified payment */ }
  }
  if (result.credited) {
    /* THE CREDITS' TERMS (founder, 2026-12-20): bought credits last a year; a membership's credits last as long as it does */
    const { recordCreditLot } = await import("../credit-lots");
    await recordCreditLot({ userId, kind: row.kind === "membership" ? "plan" : "coins", credits: coins, reference: `ledger:${row.id}` });
    await audit("purchase_credited", row, { coins, captureId, by });
    console.log(JSON.stringify({ kind: "purchase_credited", ledgerId: row.id, sku: row.sku, coins, amountMinor: row.amountCents, currency: row.currency, by }));
    try {
      after(() => sendPurchaseReceipt(row.id).catch(() => undefined));
    } catch {
      void sendPurchaseReceipt(row.id).catch(() => undefined); // outside a request scope (tests, scripts)
    }
  }
  return result;
}

function verdict(row: Row, state: ConfirmState, total?: number): ConfirmResult {
  return { state, coins: row.coinsCredited, amountMinor: row.amountCents, currency: row.currency, planId: row.planId, walletTotal: total, ledgerId: row.id };
}

/** does the money PayPal holds equal the money this row asked for? */
function sameMoney(row: Row, cap: PaypalCapture): boolean {
  return cap.amountMinor === row.amountCents && (cap.currency ?? "").toUpperCase() === row.currency.toUpperCase();
}

/**
 * Bring one purchase to its truth. `capture` = true captures an approved PayPal order (the buyer's return, the APPROVED
 * webhook, the sweep); false only reads it (a capture event that already happened).
 */
export async function confirmPurchase(rowId: string, by: "return" | "webhook" | "sweep", capture = true): Promise<ConfirmResult> {
  const row = (await db.paymentLedger.findUnique({ where: { id: rowId } })) as Row | null;
  if (!row) throw new Error("unknown purchase");
  if (row.status === "captured") {
    const w = row.userId ? await ensureWallet(row.userId) : null;
    return verdict(row, "already", w?.total);
  }
  if (!OPEN.includes(row.status)) return verdict(row, "closed");

  if (row.provider === "paypal") {
    /* SANDBOX ISOLATION — rows from before the world was recorded are sandbox (live was never on) */
    const world = (meta(row).world as string | undefined) ?? "sandbox";
    if (world !== paypalWorld()) return verdict(row, "closed");
    const cap = capture ? await capturePaypalOrder(row.providerRef) : await readPaypalOrder(row.providerRef);
    if (cap.state === "error") {
      console.error(`[payments/confirm] ${row.id} provider error: ${cap.error ?? "unknown"}`);
      return verdict(row, "error");
    }
    if (cap.state === "not_approved") return verdict(row, "not_paid");
    if (cap.state === "declined") {
      await note(row.id, "failed", { failedAt: new Date().toISOString(), reason: "declined" });
      await audit("purchase_declined", row, { by });
      return verdict(row, "not_paid");
    }
    if (!sameMoney(row, cap)) {
      /* money moved, but not the amount asked: nobody is credited blindly and nobody is ignored — the founder reviews it */
      console.error(JSON.stringify({ kind: "purchase_mismatch", ledgerId: row.id, asked: row.amountCents, askedCurrency: row.currency, landed: cap.amountMinor ?? null, landedCurrency: cap.currency ?? null }));
      await audit("purchase_mismatch", row, { landedMinor: cap.amountMinor ?? null, landedCurrency: cap.currency ?? null, by });
      await note(row.id, "review", { mismatch: { landedMinor: cap.amountMinor ?? null, landedCurrency: cap.currency ?? null, captureId: cap.captureId ?? null, at: new Date().toISOString() } });
      return verdict(row, "mismatch");
    }
    if (cap.state === "pending") {
      /* NEVER CREDITED WHILE PENDING — PayPal holds the money (a review, an eCheck, a receiving-account setting); the
         credits follow only when PAYMENT.CAPTURE.COMPLETED arrives or the sweep reads it completed */
      if (row.status !== "pending") {
        await note(row.id, "pending", { pendingSince: new Date().toISOString(), captureId: cap.captureId ?? null, pendingReason: cap.reason ?? null });
        await audit("purchase_pending", row, { reason: cap.reason ?? null, by });
      }
      return verdict(row, "pending");
    }
    const done = await creditOnce(row, cap.captureId ?? null, by);
    if (!done.credited) {
      const fresh = await db.paymentLedger.findUnique({ where: { id: row.id }, select: { status: true } });
      if (fresh?.status !== "captured") return verdict(row, "closed");
      const w = row.userId ? await ensureWallet(row.userId) : null;
      return verdict(row, "already", w?.total);
    }
    return verdict(row, "credited", done.total);
  }

  /* the card door (Stripe's hosted page) */
  const v = await verifyCardSession(row.providerRef);
  if (!v.ok) return verdict(row, "error");
  if (!v.paid) return verdict(row, "not_paid");
  const done = await creditOnce(row, null, by);
  if (!done.credited) {
    const w = row.userId ? await ensureWallet(row.userId) : null;
    return verdict(row, "already", w?.total);
  }
  return verdict(row, "credited", done.total);
}

/** the webhook's door: an order id from a verified PayPal event → the purchase it belongs to */
export async function confirmPaypalOrder(orderId: string, capture: boolean): Promise<ConfirmState | "unknown"> {
  if (!orderId) return "unknown";
  const row = await db.paymentLedger.findUnique({ where: { providerRef: orderId }, select: { id: true } });
  if (!row) return "unknown";
  return (await confirmPurchase(row.id, "webhook", capture)).state;
}

/**
 * THE SELF-HEALING SWEEP — purchases left open (the buyer closed the tab after paying, a capture was pending, a network
 * blink) are asked again. Runs for one person when they open their purchases, and from the founder's console for all.
 * Only rows between 2 minutes and 3 days old: a fresh checkout is left to the buyer, PayPal orders expire after 3 days.
 */
export async function sweepOpenPurchases(opts: { userId?: string; limit?: number } = {}): Promise<{ checked: number; credited: number }> {
  const now = Date.now();
  const rows = await db.paymentLedger.findMany({
    where: {
      provider: "paypal",
      status: { in: ["approved", "pending", "created"] },
      createdAt: { gte: new Date(now - 3 * 24 * 3600_000), lte: new Date(now - 2 * 60_000) },
      ...(opts.userId ? { userId: opts.userId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(20, Math.max(1, opts.limit ?? 5)),
    select: { id: true, status: true, metadata: true },
  });
  let credited = 0;
  const world = paypalWorld();
  for (const r of rows) {
    if ((((r.metadata ?? {}) as { world?: string }).world ?? "sandbox") !== world) continue;
    try {
      /* an order still "created" has no approval yet: read only, never capture what the buyer did not approve on PayPal */
      const out = await confirmPurchase(r.id, "sweep", r.status !== "created");
      if (out.state === "credited") credited++;
    } catch (err) {
      console.error("[payments/sweep]", r.id, err instanceof Error ? err.message : err);
    }
  }
  return { checked: rows.length, credited };
}
