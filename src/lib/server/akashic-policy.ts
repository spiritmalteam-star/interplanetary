import { db } from "@/lib/db";
import {
  AKASHIC_HOLD_OPERATION,
  AKASHIC_OPERATIONS,
  AKASHIC_UNAVAILABLE_MESSAGE,
  DEFAULT_AKASHIC_POLICY,
  evaluateAkashic,
  parseAkashicPolicy,
  type AkashicVerdict,
} from "@/lib/akashic-policy-core";

/** A stable 64-bit key for the Postgres advisory lock that serializes
    every Akashic reservation (one global budget → one global lock). */
const LOCK_KEY = 7_340_021;

export type AkashicReservation = AkashicVerdict & { holdId?: string };

/** RESERVE BEFORE GENERATING. Inside one transaction (serialized by an
    advisory lock on Postgres) the caps are judged against the recorded
    usage AND every live hold, and — if allowed — a hold row is written
    at once. Holds carry no price, so they count at the assumed price:
    unknown cost is never free. FAIL CLOSED: if the ledger cannot be
    read or written, safety cannot be established and the visitor gets a
    transparent "resting" message instead of an unmetered request. */
export async function reserveAkashic(userId: string): Promise<AkashicReservation> {
  try {
    return await db.$transaction(async (tx) => {
      try {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`;
      } catch {
        /* non-Postgres (local sqlite) has one writer — nothing to lock */
      }
      const ops = [...AKASHIC_OPERATIONS, AKASHIC_HOLD_OPERATION];
      const now = new Date();
      const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const base = { operation: { in: ops }, success: true };
      const [cfg, userCount, reqDay, reqMonth, unDay, unMonth, spendDay, spendMonth] = await Promise.all([
        tx.platformConfig.findUnique({ where: { key: "akashic_policy" } }),
        tx.usageEvent.count({ where: { ...base, userId, createdAt: { gte: since24h } } }),
        tx.usageEvent.count({ where: { ...base, createdAt: { gte: day } } }),
        tx.usageEvent.count({ where: { ...base, createdAt: { gte: month } } }),
        tx.usageEvent.count({ where: { ...base, estCostMicro: null, createdAt: { gte: day } } }),
        tx.usageEvent.count({ where: { ...base, estCostMicro: null, createdAt: { gte: month } } }),
        tx.usageEvent.aggregate({ where: { ...base, createdAt: { gte: day } }, _sum: { estCostMicro: true } }),
        tx.usageEvent.aggregate({ where: { ...base, createdAt: { gte: month } }, _sum: { estCostMicro: true } }),
      ]);
      const verdict = evaluateAkashic(parseAkashicPolicy(cfg?.value ?? DEFAULT_AKASHIC_POLICY), {
        userRequests24h: userCount,
        requestsToday: reqDay,
        requestsMonth: reqMonth,
        pricedSpendTodayMicro: spendDay._sum.estCostMicro ?? null,
        pricedSpendMonthMicro: spendMonth._sum.estCostMicro ?? null,
        unpricedRequestsToday: unDay,
        unpricedRequestsMonth: unMonth,
      });
      if (!verdict.ok) return verdict;
      const hold = await tx.usageEvent.create({
        data: { userId, operation: AKASHIC_HOLD_OPERATION, provider: "none", success: true },
        select: { id: true },
      });
      return { ok: true, holdId: hold.id } as AkashicReservation;
    });
  } catch (err) {
    console.error("[akashic] reservation unavailable — failing closed:", err instanceof Error ? err.message : err);
    return { ok: false, reason: "unavailable", message: AKASHIC_UNAVAILABLE_MESSAGE };
  }
}

/** Free the hold once the real usage is on the ledger. Best effort: a
    hold that is never released only ever over-counts (the safe side). */
export async function releaseAkashicHold(holdId: string | null | undefined): Promise<void> {
  if (!holdId) return;
  try {
    await db.usageEvent.delete({ where: { id: holdId } });
  } catch {
    /* already gone, or the ledger is resting — over-counting is safe */
  }
}
