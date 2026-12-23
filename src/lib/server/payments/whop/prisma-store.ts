import { db } from "@/lib/db";
import type { MemRow, PayRow, WhopStore } from "./engine";

/* The Prisma-backed WhopStore. The Whop tables are additive (db-guard applies them on deploy); until they exist every door fails CLOSED:
   the webhook answers 503 (Whop retries), checkout and sign-in stay shut. One untyped door, like the PayPal store. */

const D = db as unknown as Record<string, any>;

export async function whopTablesPresent(): Promise<boolean> {
  try {
    await Promise.all([D.whopWebhookEvent.count(), D.whopMembership.count(), D.whopPayment.count(), D.externalIdentity.count()]);
    return true;
  } catch {
    return false;
  }
}

const memOut = (r: any): MemRow => ({ membershipId: r.membershipId, whopUserId: r.whopUserId, userId: r.userId, planId: r.planId, planKey: r.planKey, planVersion: r.planVersion, status: r.status, cancelAtPeriodEnd: r.cancelAtPeriodEnd, periodStart: r.periodStart, periodEnd: r.periodEnd, correlationId: r.correlationId, environment: r.environment, note: r.note });
const payOut = (r: any): PayRow => ({ paymentId: r.paymentId, membershipId: r.membershipId, whopUserId: r.whopUserId, userId: r.userId, planKey: r.planKey, planVersion: r.planVersion, status: r.status, substatus: r.substatus, billingReason: r.billingReason, amountMinor: r.amountMinor, currency: r.currency, feeMinor: r.feeMinor, refundedMinor: r.refundedMinor, creditsGranted: r.creditsGranted, creditsRecovered: r.creditsRecovered, verdict: r.verdict, disputed: r.disputed, periodStart: r.periodStart, periodEnd: r.periodEnd, paidAt: r.paidAt, environment: r.environment, note: r.note });

async function audit(type: string, userId: string | null, ref: string, extra: Record<string, unknown> = {}) {
  try {
    await db.systemEvent.create({ data: { eventId: `whop:${type}:${ref}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, type: `whop.${type}`, actorType: "system", actorId: userId, source: "whop", correlationId: ref, payload: JSON.stringify({ ref, ...extra }).slice(0, 4000), deliveredAt: new Date() } });
  } catch (e) {
    console.error("[whop/audit]", type, e instanceof Error ? e.message : e);
  }
}

export function prismaWhopStore(): WhopStore {
  return {
    async recordEvent(e) {
      const ex = await D.whopWebhookEvent.findUnique({ where: { webhookId: e.webhookId } });
      if (ex) {
        if (ex.status === "processed" || ex.status === "ignored") return "duplicate";
        await D.whopWebhookEvent.update({ where: { webhookId: e.webhookId }, data: { status: "received", attempts: { increment: 1 } } });
        return "new";
      }
      try {
        await D.whopWebhookEvent.create({ data: { webhookId: e.webhookId, type: e.type, resourceId: e.resourceId, payload: e.payload as object } });
        return "new";
      } catch {
        return "duplicate"; // a concurrent delivery won the key
      }
    },
    async finishEvent(webhookId, status, note) {
      await D.whopWebhookEvent.update({ where: { webhookId }, data: { status, note: note ?? null } });
    },
    async checkout(correlationId) {
      const c = await D.whopCheckout.findUnique({ where: { correlationId } });
      return c ? { userId: c.userId, planKey: c.planKey } : null;
    },
    async completeCheckout(correlationId, membershipId) {
      await D.whopCheckout.updateMany({ where: { correlationId }, data: { status: "completed", membershipId } });
    },
    async userForWhopId(whopUserId) {
      const x = await D.externalIdentity.findUnique({ where: { provider_subject: { provider: "whop", subject: whopUserId } } });
      return x?.userId ?? null;
    },
    async membership(membershipId) {
      const r = await D.whopMembership.findUnique({ where: { membershipId } });
      return r ? memOut(r) : null;
    },
    async saveMembership(row) {
      const prev = await D.whopMembership.findUnique({ where: { membershipId: row.membershipId } });
      await D.whopMembership.upsert({ where: { membershipId: row.membershipId }, create: row, update: { ...row, userId: prev?.userId ?? row.userId } });
      if (!prev || prev.status !== row.status || prev.cancelAtPeriodEnd !== row.cancelAtPeriodEnd || (!prev.userId && row.userId)) {
        await audit("membership", row.userId, row.membershipId, { status: row.status, cancelAtPeriodEnd: row.cancelAtPeriodEnd, plan: `${row.planKey}:v${row.planVersion}`, claimed: !prev?.userId && !!row.userId });
      }
    },
    async unclaimedMemberships(whopUserId) {
      const rows = await D.whopMembership.findMany({ where: { whopUserId, userId: null } });
      return rows.map(memOut);
    },
    async payment(paymentId) {
      const r = await D.whopPayment.findUnique({ where: { paymentId } });
      return r ? payOut(r) : null;
    },
    async savePayment(row) {
      await D.whopPayment.upsert({ where: { paymentId: row.paymentId }, create: row, update: row });
    },
    async paymentsOf(membershipId) {
      const rows = await D.whopPayment.findMany({ where: { membershipId }, orderBy: { createdAt: "asc" } });
      return rows.map(payOut);
    },
    async grantPayment(p) {
      /* THE ONE GRANT: the lock is a unique column, set once. A second delivery, a retry or the claim path all meet it and stop. */
      const lock = `whop:${p.paymentId}`;
      const claimed = await D.whopPayment.updateMany({ where: { paymentId: p.paymentId, grantLock: null }, data: { grantLock: lock } }).catch(() => ({ count: 0 }));
      if (claimed.count !== 1) return "duplicate";
      try {
        const { grantWalletCredits } = await import("@/lib/server/wallet");
        const g = await grantWalletCredits(p.userId, { credits: p.credits, actionType: "SUBSCRIPTION_GRANT", referenceId: lock, description: "Membership allowance", extraMetadata: { provider: "whop", paymentId: p.paymentId, membershipId: p.membershipId, plan: `${p.planKey}:v${p.planVersion}` } });
        if ((g as { ok?: boolean }).ok === false && !(g as { duplicate?: boolean }).duplicate) throw new Error("wallet grant refused");
        /* the membership's credits last as long as the membership (founder, 2026-12-20) */
        const { recordCreditLot } = await import("@/lib/server/credit-lots");
        await recordCreditLot({ userId: p.userId, kind: "plan", credits: p.credits, reference: lock });
        /* the charge stands on the member's own purchase record, beside PayPal's (provider "whop") */
        let ledgerId: string | null = null;
        try {
          const led = await D.paymentLedger.upsert({ where: { providerRef: lock }, create: { visitorId: p.userId, userId: p.userId, provider: "whop", providerRef: lock, kind: "membership", sku: `plan:${p.planKey}:v${p.planVersion}`, amountCents: p.amountMinor, currency: p.currency, coinsCredited: p.credits, planId: p.planKey, status: "captured", metadata: { paymentId: p.paymentId, membershipId: p.membershipId } }, update: {} });
          ledgerId = led.id;
        } catch (e) {
          console.error("[whop] purchase record failed:", e instanceof Error ? e.message : e); // the credits stand; the record is reconciled
        }
        await D.whopPayment.update({ where: { paymentId: p.paymentId }, data: { creditsGranted: p.credits, verdict: "credited", userId: p.userId, ledgerId } });
        await audit("grant", p.userId, p.paymentId, { credits: p.credits, amountMinor: p.amountMinor, currency: p.currency, plan: `${p.planKey}:v${p.planVersion}` });
        return "granted";
      } catch (e) {
        /* nothing was credited: the lock is released so Whop's retry (or the claim) can try again — the wallet's own replay guard stands too */
        await D.whopPayment.updateMany({ where: { paymentId: p.paymentId, grantLock: lock, creditsGranted: 0 }, data: { grantLock: null } }).catch(() => undefined);
        throw e;
      }
    },
    async recordRefund(r) {
      try {
        await D.whopRefund.create({ data: r });
        return "new";
      } catch {
        return "duplicate";
      }
    },
    async refundedSoFar(paymentId) {
      const rows = await D.whopRefund.findMany({ where: { paymentId, status: "succeeded" }, select: { amountMinor: true } });
      return rows.reduce((a: number, x: { amountMinor: number }) => a + x.amountMinor, 0);
    },
    async recoverCredits(r) {
      const { planRefundRecovery } = await import("@/lib/server/refund-recovery");
      const chargeId = `whop:${r.paymentId}`;
      const prior = await D.refundReconciliation.findMany({ where: { chargeId, status: { in: ["applied", "approved", "proposed"] } }, select: { appliedCredits: true, recoverableCredits: true, exceptionCredits: true, status: true } });
      const already = prior.reduce((a: number, x: { appliedCredits: number | null; recoverableCredits: number; status: string }) => a + (x.status === "applied" ? (x.appliedCredits ?? 0) : x.recoverableCredits), 0);
      const alreadyEx = prior.reduce((a: number, x: { exceptionCredits: number }) => a + (x.exceptionCredits ?? 0), 0);
      const w = await D.userWallet.findUnique({ where: { userId: r.userId } });
      const plan = planRefundRecovery({ grantedCredits: r.grantedCredits, purchaseCents: r.purchaseMinor, refundedCumulativeCents: r.refundedCumulativeMinor, alreadyRecoveredCredits: already, alreadyExceptionCredits: alreadyEx, paidBalance: Math.max(0, Number(w?.paidCreditsRemaining ?? 0)) });
      if (!plan.ok) return 0;
      let created: { id: string } | null = null;
      try {
        created = await D.refundReconciliation.create({ data: { stripeEventId: r.key, chargeId, userId: r.userId, grantedCredits: r.grantedCredits, purchaseCents: r.purchaseMinor, refundedCumulativeCents: r.refundedCumulativeMinor, targetCredits: plan.targetCredits, owedCredits: plan.owedCredits, recoverableCredits: plan.recoverableCredits, exceptionCredits: plan.exceptionCredits, note: `whop ${r.kind}` } });
      } catch {
        return 0; // this refund was already reconciled
      }
      const { applyRefundRecovery } = await import("@/lib/server/reconciliation");
      const out = await applyRefundRecovery(db, created!.id, `auto:whop-${r.kind}`);
      const applied = out.ok ? (out as { applied: number }).applied : 0;
      await D.paymentLedger.updateMany({ where: { providerRef: chargeId }, data: { status: r.refundedCumulativeMinor >= r.purchaseMinor ? (r.kind === "reversal" ? "reversed" : "refunded") : "partially_refunded" } }).catch(() => undefined);
      await audit(r.kind, r.userId, r.paymentId, { recovered: applied, owed: plan.owedCredits, exception: plan.exceptionCredits });
      return applied;
    },
    async otherProviderActive(userId) {
      const n = await D.paypalSubscription?.count?.({ where: { userId, status: { in: ["active", "past_due"] } } }).catch(() => 0);
      return (n ?? 0) > 0;
    },
    async flag(kind, ref, note) {
      await D.whopReview.upsert({ where: { kind_ref: { kind, ref } }, create: { kind, ref, note: note.slice(0, 500) }, update: { note: note.slice(0, 500) } }).catch(() => undefined);
    },
  };
}

/** the user's live Whop membership (active or trialing), if any — used by the tier, the duplicate guard and Manage Membership */
export async function activeWhopMembership(userId: string) {
  try {
    return await D.whopMembership.findFirst({ where: { userId, status: { in: ["active", "trialing"] } }, orderBy: { updatedAt: "desc" } });
  } catch {
    return null;
  }
}
