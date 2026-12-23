import { db } from "@/lib/db";
import type { LedgerRow, PaypalStore, SubRow } from "./engine";

/* The Prisma-backed PaypalStore. The PayPal tables exist only in the schema the founder activates (the production Postgres schema does not
   carry them yet), so every access goes through one untyped door and a missing table fails CLOSED: the webhook answers 503 and PayPal retries
   later, nothing is half-applied, no live purchase path touches this file. */

/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

export async function paypalTablesPresent(): Promise<boolean> {
  try { await D.paypalEvent.count(); return true; } catch { return false; }
}

/** the plan table is a separate additive migration: plan routes need it, the webhook/refund/cancel paths must not */
export async function paypalPlansPresent(): Promise<boolean> {
  try { await D.paypalEvent.count(); await D.paypalPlan.count(); return true; } catch { return false; }
}

export function prismaPaypalStore(): PaypalStore {
  return {
    async recordEvent(e) {
      const ex = await D.paypalEvent.findUnique({ where: { eventId: e.eventId } });
      if (ex) {
        /* a failed or half-handled event may be handled again; a finished one never */
        if (ex.status === "processed" || ex.status === "ignored") return "duplicate";
        await D.paypalEvent.update({ where: { eventId: e.eventId }, data: { status: "received" } });
        return "new";
      }
      try {
        await D.paypalEvent.create({ data: { eventId: e.eventId, eventType: e.eventType, resourceId: e.resourceId, payload: e.payload as object } });
        return "new";
      } catch {
        return "duplicate"; // a concurrent delivery won the unique key
      }
    },
    async finishEvent(eventId, status, note) {
      await D.paypalEvent.update({ where: { eventId }, data: { status, note: note ?? null } });
    },
    async recordDispute(d) {
      const row = await D.paymentLedger.findUnique({ where: { id: d.ledgerId } });
      if (!row) return;
      const meta = (row.metadata ?? {}) as Record<string, unknown>;
      const disputes = (meta.disputes ?? {}) as Record<string, unknown>;
      disputes[d.disputeId || "unknown"] = { status: d.status, stage: d.stage, reason: d.reason, amountMinor: d.amountMinor, currency: d.currency, outcome: d.outcome, result: d.result, at: new Date().toISOString() };
      await D.paymentLedger.update({ where: { id: d.ledgerId }, data: { metadata: { ...meta, disputes } } });
      const { audit } = await import("../confirm");
      await audit(`dispute_${d.result}`, { id: row.id, userId: row.userId, amountCents: row.amountCents, currency: row.currency, sku: row.sku }, { disputeId: d.disputeId, stage: d.stage, reason: d.reason, outcome: d.outcome });
    },
    async notifyRefund(r) {
      const { sendRefundNotice } = await import("../receipt");
      await sendRefundNotice(r).catch(() => undefined);
    },
    async confirmOrder(orderId, capture) {
      const { confirmPaypalOrder } = await import("../confirm");
      return confirmPaypalOrder(orderId, capture);
    },
    async ledgerByCapture(captureId) {
      const c = await D.paypalCapture.findUnique({ where: { captureId } });
      const row = c ? await D.paymentLedger.findUnique({ where: { id: c.ledgerId } }) : await D.paymentLedger.findUnique({ where: { providerRef: captureId } });
      return row ? ({ id: row.id, userId: row.userId, amountCents: row.amountCents, currency: row.currency, coinsCredited: row.coinsCredited, status: row.status, kind: row.kind } as LedgerRow) : null;
    },
    async setLedgerStatus(id, status) {
      await D.paymentLedger.update({ where: { id }, data: { status } });
    },
    async refundedSoFar(ledgerId) {
      const rows = await D.paypalRefund.findMany({ where: { ledgerId, status: "completed" }, select: { amountMinor: true } });
      return rows.reduce((a: number, r: { amountMinor: number }) => a + r.amountMinor, 0);
    },
    async recordRefundFact(r) {
      const ex = await D.paypalRefund.findUnique({ where: { providerRefundId: r.providerRefundId } });
      if (ex) return "duplicate";
      try {
        await D.paypalRefund.create({ data: { ledgerId: r.ledgerId, userId: "", captureId: "", providerRefundId: r.providerRefundId, amountMinor: r.amountMinor, currency: r.currency, status: "completed", origin: r.origin, idempotencyKey: `fact:${r.providerRefundId}` } });
        return "new";
      } catch { return "duplicate"; }
    },
    async proposeCreditReview(r) {
      const { planRefundRecovery } = await import("../../refund-recovery");
      /* earlier refunds of the same payment already took their share: count them, so a second partial refund never takes back twice */
      const prior = await D.refundReconciliation.findMany({ where: { chargeId: r.captureId, status: { in: ["applied", "approved", "proposed"] } }, select: { appliedCredits: true, recoverableCredits: true, exceptionCredits: true, status: true } });
      const already = prior.reduce((a: number, p: { appliedCredits: number | null; recoverableCredits: number; status: string }) => a + (p.status === "applied" ? (p.appliedCredits ?? 0) : p.recoverableCredits), 0);
      const alreadyEx = prior.reduce((a: number, p: { exceptionCredits: number }) => a + (p.exceptionCredits ?? 0), 0);
      const plan = planRefundRecovery({ grantedCredits: r.grantedCredits, purchaseCents: r.purchaseCents, refundedCumulativeCents: r.refundedCumulativeCents, alreadyRecoveredCredits: already, alreadyExceptionCredits: alreadyEx, paidBalance: r.paidBalance });
      if (!plan.ok) return;
      let created: { id: string } | null = null;
      try {
        created = await D.refundReconciliation.create({ data: { stripeEventId: r.key, chargeId: r.captureId, userId: r.userId, grantedCredits: r.grantedCredits, purchaseCents: r.purchaseCents, refundedCumulativeCents: r.refundedCumulativeCents, targetCredits: plan.targetCredits, owedCredits: plan.owedCredits, recoverableCredits: plan.recoverableCredits, exceptionCredits: plan.exceptionCredits, note: `paypal ${r.kind}` } });
      } catch { /* the unique key: this notification was already reviewed */ }
      /* REFUNDED MEANS RETURNED (founder, 2026-12-13): money that went back takes its unspent credits back with it, at once and atomically.
         Credits already spent are recorded as an exception for the founder, never driven below zero. */
      if (created) {
        const { applyRefundRecovery } = await import("../../reconciliation");
        await applyRefundRecovery(db, created.id, `auto:paypal-${r.kind}`);
      }
    },
    async subscription(providerSubId) {
      const s = await D.paypalSubscription.findUnique({ where: { providerSubId } });
      return s ? ({ id: s.id, userId: s.userId, status: s.status, priceMinor: s.priceMinor, currency: s.currency, creditsPerPeriod: s.creditsPerPeriod } as SubRow) : null;
    },
    async updateSubscription(providerSubId, patch) {
      await D.paypalSubscription.updateMany({ where: { providerSubId }, data: patch });
    },
    async grantPeriod(subId, providerTxnId, credits) {
      const { grantWalletCredits } = await import("@/lib/server/wallet");
      const sub = await D.paypalSubscription.findUnique({ where: { id: subId } });
      if (!sub) return "duplicate";
      try { await D.paypalPeriodGrant.create({ data: { providerTxnId, subscriptionId: subId, credits } }); } catch { return "duplicate"; }
      await grantWalletCredits(sub.userId, { credits, actionType: "SUBSCRIPTION_GRANT", referenceId: `paypal:${providerTxnId}`, description: "Membership allowance", extraMetadata: { subscriptionId: subId } });
      /* the membership's credits last as long as the membership (founder, 2026-12-20) */
      const { recordCreditLot } = await import("@/lib/server/credit-lots");
      await recordCreditLot({ userId: sub.userId, kind: "plan", credits, reference: `paypal:${providerTxnId}` });
      /* every membership charge is a purchase on the member's own record: it can be seen in their history, asked back and refunded like any other */
      try {
        const led = await D.paymentLedger.create({ data: { visitorId: sub.userId, userId: sub.userId, provider: "paypal", providerRef: `paypal-sale:${providerTxnId}`, kind: "membership", sku: `plan:${sub.planKey}:v${sub.planVersion}`, amountCents: sub.priceMinor, currency: sub.currency, coinsCredited: credits, planId: sub.planKey, status: "captured", metadata: { subscriptionId: subId, saleId: providerTxnId } } });
        await D.paypalCapture.create({ data: { captureId: providerTxnId, ledgerId: led.id } });
        /* the member's receipt for this charge, like any purchase (once: keyed to the purchase) */
        const { sendPurchaseReceipt } = await import("../receipt");
        await Promise.race([sendPurchaseReceipt(led.id).catch(() => undefined), new Promise((r) => setTimeout(r, 8000))]);
      } catch (e) {
        console.error("[paypal] membership charge record failed:", e instanceof Error ? e.message : e); // the credits stand; the record is reconciled
      }
      return "granted";
    },
    async paidBalance(userId) {
      const w = await D.userWallet.findUnique({ where: { userId } });
      return Math.max(0, Number(w?.paidCreditsRemaining ?? 0));
    },
  };
}

/* ---- the refund desk's store ---- */
import type { RefundRow, RefundStore } from "./refunds";

export function prismaRefundStore(): RefundStore {
  return {
    async get(id) {
      const r = await D.paypalRefund.findUnique({ where: { id } });
      return r ? (r as RefundRow) : null;
    },
    async update(id, patch) {
      const { providerRefundId, decidedBy, note, status } = patch;
      await D.paypalRefund.update({ where: { id }, data: { ...(status ? { status } : {}), ...(providerRefundId ? { providerRefundId } : {}), ...(decidedBy ? { decidedBy } : {}), ...(note !== undefined ? { note } : {}) } });
    },
    async ledgerTotals(ledgerId) {
      const l = await D.paymentLedger.findUnique({ where: { id: ledgerId } });
      const rows = await D.paypalRefund.findMany({ where: { ledgerId }, select: { amountMinor: true, status: true } });
      const sum = (f: (s: string) => boolean) => rows.filter((r: { status: string }) => f(r.status)).reduce((a: number, r: { amountMinor: number }) => a + r.amountMinor, 0);
      return { purchaseMinor: Number(l?.amountCents ?? 0), refundedMinor: sum((s) => s === "completed"), pendingMinor: sum((s) => s === "requested" || s === "approved" || s === "pending_provider") };
    },
  };
}

/* ---- the plan desk's store ---- */
import type { PlanStore, StoredPlan } from "./plans";
import { paypalWorld } from "@/lib/server/payments/providers/paypal";

/* PLAN IDS BELONG TO ONE PAYPAL WORLD (founder, 2026-12-18): the plans were first provisioned while the house ran in sandbox, and
   the live world was then handed those sandbox plan ids — PayPal refused every live membership. Each world now keeps its own ids
   in PlatformConfig "paypal_plan_ids" ({ live: { "key:version": ids }, sandbox: {...} }); the old columns are read only as the
   sandbox world's legacy ids. No schema change. */
type PlanIds = { providerProductId: string; providerPlanId: string };
type PlanIdMap = Partial<Record<"live" | "sandbox", Record<string, PlanIds>>>;
async function readPlanIds(): Promise<PlanIdMap> {
  const row = await db.platformConfig.findUnique({ where: { key: "paypal_plan_ids" } }).catch(() => null);
  return ((row?.value as PlanIdMap | undefined) ?? {}) as PlanIdMap;
}

export function prismaPlanStore(world: "live" | "sandbox" = paypalWorld()): PlanStore {
  return {
    async list() {
      const [rows, ids] = await Promise.all([D.paypalPlan.findMany({ orderBy: [{ key: "asc" }, { version: "asc" }] }), readPlanIds()]);
      const mine = ids[world] ?? {};
      return rows.map((r: any) => {
        const own = mine[`${r.key}:${r.version}`];
        const legacy = world === "sandbox" ? { providerProductId: r.providerProductId ?? null, providerPlanId: r.providerPlanId ?? null } : { providerProductId: null, providerPlanId: null };
        return { key: r.key, version: r.version, label: r.label, priceMinor: r.priceMinor, currency: r.currency, creditsPerPeriod: r.creditsPerPeriod, interval: r.interval, approved: r.approved, ...(own ?? legacy) } as StoredPlan;
      });
    },
    async upsertApproved(p, actor) {
      await D.paypalPlan.create({ data: { key: p.key, version: p.version, label: p.label, priceMinor: p.priceMinor, currency: p.currency, creditsPerPeriod: p.creditsPerPeriod, interval: p.interval, approved: true, approvedBy: actor } });
    },
    async setProvider(key, version, planIds) {
      const all = await readPlanIds();
      const next: PlanIdMap = { ...all, [world]: { ...(all[world] ?? {}), [`${key}:${version}`]: planIds } };
      await db.platformConfig.upsert({ where: { key: "paypal_plan_ids" }, create: { key: "paypal_plan_ids", value: next as never, updatedBy: `paypal-${world}` }, update: { value: next as never, updatedBy: `paypal-${world}` } });
    },
    async createSubscription(s) {
      await D.paypalSubscription.create({ data: { providerSubId: s.providerSubId, userId: s.userId, planKey: s.plan.key, planVersion: s.plan.version, priceMinor: s.plan.priceMinor, currency: s.plan.currency, creditsPerPeriod: s.plan.creditsPerPeriod, status: "approval_pending" } });
    },
    async activeSubscriptionFor(userId) {
      if ((await D.paypalSubscription.count({ where: { userId, status: { in: ["active", "past_due"] } } })) > 0) return true;
      /* one recurring membership across providers: an active Whop membership also counts (the table may not exist yet) */
      const whop = await D.whopMembership?.count?.({ where: { userId, status: { in: ["active", "trialing", "past_due"] } } }).catch(() => 0);
      return (whop ?? 0) > 0;
    },
  };
}
