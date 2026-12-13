/* ------------------------------------------------------------------ */
/*  FINANCIAL RECONCILIATION — read-only Stripe sync + refund queue.   */
/*                                                                     */
/*  · syncFees: reads actual processing fees (gross / fee / net /      */
/*    settlement currency / exchange rate / dispute fees) from Stripe  */
/*    with READ calls only. Pending = Stripe has no balance            */
/*    transaction yet; unavailable = it will never have one here       */
/*    (e.g. a subscription checkout without a payment intent). A fee   */
/*    is never zero unless Stripe says zero.                           */
/*  · proposeRefundRecoveries: for each recorded refund, finds the     */
/*    original purchase and its credit grant and writes a PROPOSAL     */
/*    (pure arithmetic in refund-recovery.ts). Nothing moves.          */
/*  · decide / apply: the founder approves; apply is refused unless    */
/*    the policy is "review" (default "off"), moves only the PAID pool */
/*    and never below zero, returns the credits to the deposit well,   */
/*    and can run exactly once (claim by status).                      */
/*                                                                     */
/*  This module never initiates a payment, refund or transfer.         */
/*  Dependency-injected (db, stripe) so CI runs it on real Postgres    */
/*  with a fake reader.                                                */
/* ------------------------------------------------------------------ */

import type { PrismaClient } from "@prisma/client";
import { planRefundRecovery } from "./refund-recovery.ts";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** the only Stripe calls this module is allowed to make — all reads */
export interface StripeReader {
  checkout: { sessions: { retrieve(id: string, p?: Any): Promise<Any>; list(p: Any): Promise<{ data: Any[] }> } };
  disputes: { retrieve(id: string, p?: Any): Promise<Any> };
}

export type RecoveryPolicyMode = "off" | "review";
const POLICY_KEY = "refund_recovery_policy";
const isUnique = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

export async function getRecoveryPolicy(db: PrismaClient): Promise<RecoveryPolicyMode> {
  const row = await db.platformConfig.findUnique({ where: { key: POLICY_KEY } });
  const m = (row?.value as { mode?: string } | null)?.mode;
  return m === "review" ? "review" : "off";
}
export async function setRecoveryPolicy(db: PrismaClient, mode: RecoveryPolicyMode, by: string) {
  const value = { mode };
  await db.platformConfig.upsert({ where: { key: POLICY_KEY }, create: { key: POLICY_KEY, value, updatedBy: by }, update: { value, updatedBy: by } });
}

const intOrNull = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : null);

/* ----------------------------- fees ------------------------------ */
export async function syncFees(db: PrismaClient, stripe: StripeReader, limit = 25) {
  let verified = 0, pending = 0, unavailable = 0;

  const done = (await db.paymentFee.findMany({ where: { kind: "charge", status: { in: ["verified", "unavailable"] } }, select: { checkoutSessionId: true }, take: 5000 })).map((r) => r.checkoutSessionId);
  const payments = await db.payment.findMany({ where: { stripeId: { startsWith: "cs_" }, NOT: { stripeId: { in: done.filter((x): x is string => !!x) } } }, orderBy: { createdAt: "asc" }, take: limit });
  for (const p of payments) {
    let row: { objectId: string; data: Any };
    try {
      const s = await stripe.checkout.sessions.retrieve(p.stripeId, { expand: ["payment_intent.latest_charge.balance_transaction"] });
      const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
      const ch = pi?.latest_charge && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
      const bt = ch?.balance_transaction && typeof ch.balance_transaction === "object" ? ch.balance_transaction : null;
      const objectId = ch?.id ?? `cs:${p.stripeId}`;
      const base = { kind: "charge", checkoutSessionId: p.stripeId, paymentIntentId: pi?.id ?? null, userId: p.userId ?? null };
      if (bt) {
        row = { objectId, data: { ...base, grossCents: intOrNull(bt.amount), feeCents: intOrNull(bt.fee), netCents: intOrNull(bt.net), currency: ch.currency ?? null, settlementCurrency: bt.currency ?? null, exchangeRate: bt.exchange_rate != null ? String(bt.exchange_rate) : null, feeBreakdown: bt.fee_details ?? null, status: "verified" } };
        verified++;
      } else if (pi) {
        row = { objectId, data: { ...base, status: "pending" } };
        pending++;
      } else {
        /* a subscription checkout carries its payment on an invoice, not read here */
        row = { objectId, data: { ...base, status: "unavailable" } };
        unavailable++;
      }
    } catch (e) {
      console.error("[reconciliation] fee read failed:", e instanceof Error ? e.message : e);
      continue;
    }
    await db.paymentFee.upsert({ where: { objectId: row.objectId }, create: { objectId: row.objectId, ...row.data } as never, update: { ...row.data, syncedAt: new Date() } as never });
  }

  /* dispute fees */
  const disputes = await db.paymentEvent.findMany({ where: { kind: { in: ["dispute_opened", "dispute_closed"] } }, select: { stripeObjectId: true, userId: true }, distinct: ["stripeObjectId"], take: limit });
  for (const d of disputes) {
    const existing = await db.paymentFee.findUnique({ where: { objectId: d.stripeObjectId } });
    if (existing && existing.status === "verified") continue;
    try {
      const dp = await stripe.disputes.retrieve(d.stripeObjectId, { expand: ["balance_transactions"] });
      const bts: Any[] = Array.isArray(dp.balance_transactions) ? dp.balance_transactions.filter((b: unknown) => b && typeof b === "object") : [];
      const data = bts.length
        ? { kind: "dispute", userId: d.userId, grossCents: intOrNull(dp.amount), feeCents: bts.reduce((a, b) => a + (intOrNull(b.fee) ?? 0), 0), netCents: bts.reduce((a, b) => a + (intOrNull(b.net) ?? 0), 0), currency: dp.currency ?? null, settlementCurrency: bts[0].currency ?? null, feeBreakdown: bts.flatMap((b) => b.fee_details ?? []), status: "verified" }
        : { kind: "dispute", userId: d.userId, grossCents: intOrNull(dp.amount), currency: dp.currency ?? null, status: "pending" };
      data.status === "verified" ? verified++ : pending++;
      await db.paymentFee.upsert({ where: { objectId: d.stripeObjectId }, create: { objectId: d.stripeObjectId, ...data } as never, update: { ...data, syncedAt: new Date() } as never });
    } catch (e) {
      console.error("[reconciliation] dispute read failed:", e instanceof Error ? e.message : e);
    }
  }
  return { verified, pending, unavailable };
}

/* ------------------------- refund proposals ---------------------- */
export async function proposeRefundRecoveries(db: PrismaClient, stripe: StripeReader, limit = 50) {
  const have = (await db.refundReconciliation.findMany({ select: { stripeEventId: true }, take: 10000 })).map((r) => r.stripeEventId);
  const events = await db.paymentEvent.findMany({ where: { kind: "refund", NOT: { stripeEventId: { in: have } } }, orderBy: { occurredAt: "asc" }, take: limit });
  let proposed = 0, unresolved = 0;
  for (const ev of events) {
    const chargeId = ev.chargeId ?? ev.stripeObjectId;
    const mkUnresolved = (note: string) => db.refundReconciliation.create({ data: { stripeEventId: ev.stripeEventId, chargeId, userId: ev.userId, grantedCredits: 0, purchaseCents: 0, refundedCumulativeCents: ev.amountCents, targetCredits: 0, owedCredits: 0, recoverableCredits: 0, exceptionCredits: 0, status: "unresolved", note } });
    try {
      let sessionId: string | null = null;
      if (ev.paymentIntentId) {
        const l = await stripe.checkout.sessions.list({ payment_intent: ev.paymentIntentId, limit: 1 });
        sessionId = l.data[0]?.id ?? null;
      }
      const pay = sessionId ? await db.payment.findUnique({ where: { stripeId: sessionId } }) : null;
      if (!sessionId || !pay || !pay.userId) { await mkUnresolved("original purchase not found"); unresolved++; continue; }
      const grants = await db.creditLedger.findMany({ where: { userId: pay.userId, actionType: { in: ["TOPUP_PURCHASE", "SUBSCRIPTION_GRANT"] } }, orderBy: { createdAt: "desc" }, take: 500, select: { creditsDeducted: true, metadata: true } });
      const grant = grants.find((g) => { const r = (g.metadata as { referenceId?: string } | null)?.referenceId; return r === `topup:${sessionId}` || r === `sub-active:${sessionId}`; });
      if (!grant) { await db.refundReconciliation.create({ data: { stripeEventId: ev.stripeEventId, chargeId, checkoutSessionId: sessionId, userId: pay.userId, grantedCredits: 0, purchaseCents: pay.amountCents, refundedCumulativeCents: ev.amountCents, targetCredits: 0, owedCredits: 0, recoverableCredits: 0, exceptionCredits: 0, status: "unresolved", note: "credit grant for this purchase not found in the ledger" } }); unresolved++; continue; }
      /* per-charge critical section: the lock row serialises concurrent proposers, so the
         cumulative "already accounted" figure is always read after the previous proposal committed */
      const grantedCredits = grant.creditsDeducted;
      const userId = pay.userId;
      const out = await db.$transaction(async (tx) => {
        await tx.platformConfig.upsert({ where: { key: `reflock:${chargeId}` }, create: { key: `reflock:${chargeId}`, value: { n: 1 } }, update: { value: { n: Date.now() } } });
        const dup = await tx.refundReconciliation.findUnique({ where: { stripeEventId: ev.stripeEventId } });
        if (dup) return "dup" as const;
        const prior = await tx.refundReconciliation.aggregate({ where: { chargeId, status: { notIn: ["dismissed", "unresolved"] } }, _sum: { recoverableCredits: true, exceptionCredits: true } });
        const wallet = await tx.userWallet.findUnique({ where: { userId } });
        const plan = planRefundRecovery({ grantedCredits, purchaseCents: pay.amountCents, refundedCumulativeCents: ev.amountCents, alreadyRecoveredCredits: prior._sum.recoverableCredits ?? 0, alreadyExceptionCredits: prior._sum.exceptionCredits ?? 0, paidBalance: wallet?.paidCreditsRemaining ?? 0 });
        if (!plan.ok) return "bad" as const;
        await tx.refundReconciliation.create({ data: { stripeEventId: ev.stripeEventId, chargeId, checkoutSessionId: sessionId, userId, grantedCredits, purchaseCents: pay.amountCents, refundedCumulativeCents: ev.amountCents, targetCredits: plan.targetCredits, owedCredits: plan.owedCredits, recoverableCredits: plan.recoverableCredits, exceptionCredits: plan.exceptionCredits, status: plan.owedCredits > 0 ? "proposed" : "dismissed", note: plan.owedCredits > 0 ? null : "nothing further owed (already accounted)" } });
        return "ok" as const;
      });
      if (out === "bad") { await mkUnresolved("amounts could not be reconciled"); unresolved++; continue; }
      if (out === "dup") continue;
      proposed++;
    } catch (e) {
      if (isUnique(e)) continue; /* a concurrent twin already wrote it (or the lock row was created by a twin — the next sync retries) */
      console.error("[reconciliation] proposal failed:", e instanceof Error ? e.message : e);
    }
  }
  return { proposed, unresolved };
}

/* ------------------------ founder decisions ---------------------- */
export async function decide(db: PrismaClient, id: string, action: "approve" | "dismiss", by: string) {
  const to = action === "approve" ? "approved" : "dismissed";
  const r = await db.refundReconciliation.updateMany({ where: { id, status: "proposed" }, data: { status: to, decidedBy: by.slice(0, 120), decidedAt: new Date() } });
  return r.count === 1;
}

export type ApplyResult = { ok: true; applied: number; shortfall: number } | { ok: false; reason: "policy_off" | "not_approved" | "error" };

/** executes an APPROVED proposal exactly once; only the paid pool, never below zero */
export async function applyApproved(db: PrismaClient, id: string, by: string): Promise<ApplyResult> {
  if ((await getRecoveryPolicy(db)) !== "review") return { ok: false, reason: "policy_off" };
  try {
    return await db.$transaction(async (tx) => {
      const claim = await tx.refundReconciliation.updateMany({ where: { id, status: "approved" }, data: { status: "applied", decidedBy: by.slice(0, 120), decidedAt: new Date() } });
      if (claim.count !== 1) return { ok: false as const, reason: "not_approved" as const };
      const r = await tx.refundReconciliation.findUniqueOrThrow({ where: { id } });
      let take = 0;
      if (r.userId && r.recoverableCredits > 0) {
        const w = await tx.userWallet.findUnique({ where: { userId: r.userId } });
        take = Math.min(r.recoverableCredits, w?.paidCreditsRemaining ?? 0);
        if (take > 0) {
          const moved = await tx.userWallet.updateMany({ where: { userId: r.userId, paidCreditsRemaining: { gte: take } }, data: { paidCreditsRemaining: { decrement: take } } });
          if (moved.count !== 1) throw new Error("RACE"); // consumption landed between read and write: roll back, the founder re-applies
          await tx.creditLedger.create({ data: { userId: r.userId, actionType: "REFUND_RECOVERY", creditsDeducted: -take, metadata: { reconciliationId: r.id, chargeId: r.chargeId } } });
          await tx.depositLedger.create({ data: { direction: "in", amount: take, reference: `refund:${r.chargeId}`.slice(0, 200), actorEmail: by.slice(0, 200), userId: r.userId, note: "unspent credits of a refunded purchase returned to the well" } });
        }
      }
      const shortfall = r.recoverableCredits - take;
      await tx.refundReconciliation.update({ where: { id }, data: { appliedCredits: take, recoverableCredits: take, exceptionCredits: r.exceptionCredits + shortfall, note: shortfall > 0 ? "part was consumed before recovery — recorded as an exception" : r.note } });
      return { ok: true as const, applied: take, shortfall };
    });
  } catch (e) {
    console.error("[reconciliation] apply failed:", e instanceof Error ? e.message : e);
    return { ok: false, reason: "error" };
  }
}

/** REFUNDED MEANS RETURNED — the automatic twin of applyApproved, for a PayPal refund the founder already decided: claims a fresh proposal
 *  exactly once, takes back only what is unspent (never below zero, never more than the proposal), and records the rest as an exception. */
export async function applyRefundRecovery(db: PrismaClient, id: string, by: string): Promise<ApplyResult> {
  try {
    return await db.$transaction(async (tx) => {
      const claim = await tx.refundReconciliation.updateMany({ where: { id, status: "proposed" }, data: { status: "applied", decidedBy: by.slice(0, 120), decidedAt: new Date() } });
      if (claim.count !== 1) return { ok: false as const, reason: "not_approved" as const };
      const r = await tx.refundReconciliation.findUniqueOrThrow({ where: { id } });
      let take = 0;
      if (r.userId && r.owedCredits > 0) {
        const w = await tx.userWallet.findUnique({ where: { userId: r.userId } });
        take = Math.min(r.owedCredits, Math.max(0, w?.paidCreditsRemaining ?? 0));
        if (take > 0) {
          const moved = await tx.userWallet.updateMany({ where: { userId: r.userId, paidCreditsRemaining: { gte: take } }, data: { paidCreditsRemaining: { decrement: take } } });
          if (moved.count !== 1) throw new Error("RACE");
          await tx.creditLedger.create({ data: { userId: r.userId, actionType: "REFUND_RECOVERY", creditsDeducted: -take, metadata: { reconciliationId: r.id, chargeId: r.chargeId, automatic: true } } });
          await tx.depositLedger.create({ data: { direction: "in", amount: take, reference: `refund:${r.chargeId}`.slice(0, 200), actorEmail: by.slice(0, 200), userId: r.userId, note: "unspent credits of a refunded payment returned automatically" } });
        }
      }
      const shortfall = Math.max(0, r.owedCredits - take);
      await tx.refundReconciliation.update({ where: { id }, data: { appliedCredits: take, recoverableCredits: take, exceptionCredits: shortfall, note: shortfall > 0 ? "part was already spent — recorded as an exception" : r.note } });
      return { ok: true as const, applied: take, shortfall };
    });
  } catch (e) {
    /* a race with spending leaves the proposal untouched (rolled back): the founder's desk shows it and can apply it */
    console.error("[reconciliation] automatic recovery failed:", e instanceof Error ? e.message : e);
    return { ok: false, reason: "error" };
  }
}
