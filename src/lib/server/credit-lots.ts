/* ------------------------------------------------------------------ */
/*  THE CREDITS' TERMS (founder, 2026-12-20: "the packed credits       */
/*  expire by the end of the membership, while bought coins don't      */
/*  expire for 1 year").                                               */
/*                                                                     */
/*  Every PAID grant from now on is kept as a lot (CreditLot):         */
/*   - "plan"  — a membership's credits: they last while the           */
/*               membership lasts and end with it;                     */
/*   - "coins" — bought credits: they last 365 days from the purchase. */
/*  The wallet's paidCreditsRemaining stays the one spendable total;   */
/*  the lots only say which part of it ends when.                      */
/*                                                                     */
/*  Spending order (the visitor's advantage): membership credits      */
/*  first, then the coins that end soonest. The sweep (lazy, on every  */
/*  wallet read, at most once a minute per visitor) reconciles the     */
/*  lots with the wallet and retires what has ended — an EXPIRY row in */
/*  the ledger, never a balance below zero.                            */
/*                                                                     */
/*  Never stricter than promised: credits held before this law have no */
/*  lot and never end; complimentary and founder grants make no lot;   */
/*  anything that fails here is skipped and the credits simply stay.   */
/*  A pending or unverified payment never reaches this file — lots are */
/*  made only after a purchase is captured and credited.               */
/* ------------------------------------------------------------------ */

import { db } from "@/lib/db";
import { reconcileLots, type LotRow } from "./credit-lots-core";

export { reconcileLots, spendOrder, type LotRow } from "./credit-lots-core";

export const COINS_VALID_DAYS = 365;
/** a membership paid once by card or PayPal (monthly) is open this long after its charge, a few days' grace included */
const MEMBERSHIP_PERIOD_DAYS = 34;
const DAY = 24 * 60 * 60 * 1000;

export type LotKind = "plan" | "coins";

/* the lots' table may not exist yet on a database the schema guard has not reached — every call is guarded */
const lots = () => (db as any).creditLot as {
  create: (a: unknown) => Promise<unknown>;
  findMany: (a: unknown) => Promise<LotRow[]>;
  update: (a: unknown) => Promise<unknown>;
} | undefined;

/** a paid grant becomes a lot (best effort, idempotent by reference — called after the credits were added) */
export async function recordCreditLot(input: { userId: string; kind: LotKind; credits: number; reference: string; at?: Date }): Promise<void> {
  const credits = Math.max(0, Math.floor(input.credits));
  const L = lots();
  if (!credits || !L) return;
  const at = input.at ?? new Date();
  try {
    /* the first lot measures the old credits once: everything already held (before this grant) never ends */
    const w = await db.userWallet.findUnique({ where: { userId: input.userId } });
    if (w && (w as any).endlessCredits == null) {
      const open = await L.findMany({ where: { userId: input.userId, expiredAt: null }, select: { id: true, kind: true, granted: true, remaining: true, expiresAt: true, createdAt: true } });
      const inLots = open.reduce((a, r) => a + r.remaining, 0);
      await db.userWallet.update({ where: { userId: input.userId }, data: { endlessCredits: Math.max(0, w.paidCreditsRemaining - credits - inLots) } as never });
    }
    await L.create({
      data: {
        userId: input.userId,
        kind: input.kind,
        granted: credits,
        remaining: credits,
        expiresAt: input.kind === "coins" ? new Date(at.getTime() + COINS_VALID_DAYS * DAY) : null,
        reference: input.reference.slice(0, 190),
      },
    });
  } catch {
    /* already recorded (the unique reference), or the table is not there yet: the credits stay, without an end */
  }
  lastSweep.delete(input.userId);
}

/** has this visitor's membership ended? (open while a PayPal membership is active, or within the period of its last charge) */
export async function membershipEnded(userId: string, now = new Date()): Promise<boolean> {
  try {
    const D = db as any;
    const subs: { status: string; currentPeriodEnd: Date | null }[] = (await D.paypalSubscription?.findMany({ where: { userId }, select: { status: true, currentPeriodEnd: true } }).catch(() => [])) ?? [];
    if (subs.some((s) => s.status === "active" || s.status === "past_due")) return false;
    /* a Whop membership Whop still calls active, trialing or past due keeps its plan credits too */
    const whop: { status: string; periodEnd: Date | null }[] = (await D.whopMembership?.findMany({ where: { userId }, select: { status: true, periodEnd: true } }).catch(() => [])) ?? [];
    if (whop.some((s) => s.status === "active" || s.status === "trialing" || s.status === "past_due")) return false;
    for (const s of whop) if (s.periodEnd) subs.push({ status: s.status, currentPeriodEnd: s.periodEnd });
    let until = 0;
    for (const s of subs) if (s.currentPeriodEnd) until = Math.max(until, new Date(s.currentPeriodEnd).getTime());
    const lastCharge = await db.paymentLedger
      .findFirst({ where: { userId, kind: "membership", status: { in: ["captured", "partially_refunded"] } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } })
      .catch(() => null);
    if (lastCharge) until = Math.max(until, lastCharge.createdAt.getTime() + MEMBERSHIP_PERIOD_DAYS * DAY);
    const w = await db.userWallet.findUnique({ where: { userId }, select: { planTier: true, stripeSubscriptionId: true } }).catch(() => null);
    if (w?.stripeSubscriptionId && w.planTier !== "FREE") return false;
    return until > 0 && until < now.getTime();
  } catch {
    return false; // when unsure, nothing ends
  }
}

const lastSweep = new Map<string, number>();
const SWEEP_GAP_MS = 60_000;

/**
 * The sweep: reconcile the lots with the wallet, then retire what has ended (coins past their year; membership credits once the
 * membership is over). Throttled per visitor; never throws.
 */
export async function sweepCreditLots(userId: string, opts: { force?: boolean; now?: Date } = {}): Promise<{ expired: number }> {
  const now = opts.now ?? new Date();
  const L = lots();
  if (!L || !userId) return { expired: 0 };
  if (!opts.force) {
    const last = lastSweep.get(userId) ?? 0;
    if (now.getTime() - last < SWEEP_GAP_MS) return { expired: 0 };
  }
  lastSweep.set(userId, now.getTime());
  if (lastSweep.size > 5000) lastSweep.clear();
  try {
    const rows = await L.findMany({ where: { userId, expiredAt: null }, select: { id: true, kind: true, granted: true, remaining: true, expiresAt: true, createdAt: true } });
    if (!rows.length) return { expired: 0 };
    const wallet = await db.userWallet.findUnique({ where: { userId } });
    if (!wallet) return { expired: 0 };
    const endlessBefore = Number((wallet as any).endlessCredits ?? 0);
    const rec = reconcileLots(rows, wallet.paidCreditsRemaining, endlessBefore);
    const next = rec.lots;
    for (const r of rows) {
      const v = next.get(r.id) ?? r.remaining;
      if (v !== r.remaining) await L.update({ where: { id: r.id }, data: { remaining: v } });
    }
    if (rec.endless !== endlessBefore) await db.userWallet.update({ where: { userId }, data: { endlessCredits: rec.endless } as never });
    const planOver = rows.some((r) => r.kind === "plan" && (next.get(r.id) ?? 0) > 0) ? await membershipEnded(userId, now) : false;
    let expired = 0;
    for (const r of rows) {
      const left = next.get(r.id) ?? 0;
      const ends = r.kind === "coins" ? !!r.expiresAt && r.expiresAt.getTime() <= now.getTime() : planOver;
      if (!ends) continue;
      /* the ending part leaves the wallet (never below zero) and the lot is closed, with its own ledger row */
      const out = await db.$transaction(async (tx) => {
        const w = await tx.userWallet.findUnique({ where: { userId }, select: { paidCreditsRemaining: true } });
        const take = Math.max(0, Math.min(left, w?.paidCreditsRemaining ?? 0));
        if (take > 0) {
          const moved = await tx.userWallet.updateMany({ where: { userId, paidCreditsRemaining: { gte: take } }, data: { paidCreditsRemaining: { decrement: take } } });
          if (moved.count === 0) return 0;
          await tx.creditLedger.create({
            data: {
              userId,
              actionType: "CREDIT_EXPIRY",
              creditsDeducted: -take,
              metadata: {
                description: r.kind === "coins" ? "Bought credits ended after one year" : "Membership credits ended with the membership",
                lotId: r.id,
                kind: r.kind,
              },
            },
          });
        }
        await (tx as any).creditLot.update({ where: { id: r.id }, data: { remaining: 0, expiredAt: now } });
        return take;
      });
      expired += out;
    }
    return { expired };
  } catch (err) {
    console.error("[credit-lots] sweep skipped:", err instanceof Error ? err.message : err);
    return { expired: 0 };
  }
}

/** what the visitor holds and when it ends — for the wallet's own page */
export async function creditTerms(userId: string): Promise<{ plan: number; coins: { credits: number; endsAt: string }[]; open: number } | null> {
  const L = lots();
  if (!L) return null;
  try {
    const rows = await L.findMany({ where: { userId, expiredAt: null }, select: { id: true, kind: true, granted: true, remaining: true, expiresAt: true, createdAt: true } });
    const wallet = await db.userWallet.findUnique({ where: { userId } });
    const paid = wallet?.paidCreditsRemaining ?? 0;
    const plan = rows.filter((r) => r.kind === "plan").reduce((a, r) => a + r.remaining, 0);
    const coins = rows.filter((r) => r.kind === "coins" && r.remaining > 0 && r.expiresAt).map((r) => ({ credits: r.remaining, endsAt: (r.expiresAt as Date).toISOString() }));
    const tracked = plan + coins.reduce((a, c) => a + c.credits, 0);
    return { plan, coins, open: Math.max(0, paid - tracked) };
  } catch {
    return null;
  }
}
