import { db } from "@/lib/db";
import {
  AKASHIC_OPERATIONS,
  DEFAULT_AKASHIC_POLICY,
  evaluateAkashic,
  parseAkashicPolicy,
  type AkashicVerdict,
} from "@/lib/akashic-policy-core";

/** Reads the founder's policy and the real recorded usage, then judges.
    Unknown provider costs are counted at the assumed price, never as
    free. If the database itself cannot be read, the DEFAULT caps cannot
    be checked either — the visitor is let through for that one breath
    (a resting vault must not close the library), and the next read
    judges again. */
export async function checkAkashicAllowance(userId: string): Promise<AkashicVerdict> {
  try {
    const ops = [...AKASHIC_OPERATIONS];
    const now = new Date();
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const base = { operation: { in: ops }, success: true };
    const [cfg, userCount, reqDay, reqMonth, unDay, unMonth, spendDay, spendMonth] = await Promise.all([
      db.platformConfig.findUnique({ where: { key: "akashic_policy" } }),
      db.usageEvent.count({ where: { ...base, userId, createdAt: { gte: since24h } } }),
      db.usageEvent.count({ where: { ...base, createdAt: { gte: day } } }),
      db.usageEvent.count({ where: { ...base, createdAt: { gte: month } } }),
      db.usageEvent.count({ where: { ...base, estCostMicro: null, createdAt: { gte: day } } }),
      db.usageEvent.count({ where: { ...base, estCostMicro: null, createdAt: { gte: month } } }),
      db.usageEvent.aggregate({ where: { ...base, createdAt: { gte: day } }, _sum: { estCostMicro: true } }),
      db.usageEvent.aggregate({ where: { ...base, createdAt: { gte: month } }, _sum: { estCostMicro: true } }),
    ]);
    return evaluateAkashic(parseAkashicPolicy(cfg?.value ?? DEFAULT_AKASHIC_POLICY), {
      userRequests24h: userCount,
      requestsToday: reqDay,
      requestsMonth: reqMonth,
      pricedSpendTodayMicro: spendDay._sum.estCostMicro ?? null,
      pricedSpendMonthMicro: spendMonth._sum.estCostMicro ?? null,
      unpricedRequestsToday: unDay,
      unpricedRequestsMonth: unMonth,
    });
  } catch {
    return { ok: true };
  }
}
