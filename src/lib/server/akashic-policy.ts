import { db } from "@/lib/db";
import {
  AKASHIC_OPERATIONS,
  evaluateAkashic,
  parseAkashicPolicy,
  type AkashicVerdict,
} from "@/lib/akashic-policy-core";

/** Reads the founder's policy and the real recorded usage, then judges.
    A database that rests never blocks a visitor: unknown reads as allowed. */
export async function checkAkashicAllowance(userId: string): Promise<AkashicVerdict> {
  try {
    const ops = [...AKASHIC_OPERATIONS];
    const now = new Date();
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const [cfg, userCount, today, monthSum] = await Promise.all([
      db.platformConfig.findUnique({ where: { key: "akashic_policy" } }),
      db.usageEvent.count({
        where: { userId, operation: { in: ops }, success: true, createdAt: { gte: since24h } },
      }),
      db.usageEvent.aggregate({
        where: { operation: { in: ops }, createdAt: { gte: day } },
        _sum: { estCostMicro: true },
      }),
      db.usageEvent.aggregate({
        where: { operation: { in: ops }, createdAt: { gte: month } },
        _sum: { estCostMicro: true },
      }),
    ]);
    return evaluateAkashic(parseAkashicPolicy(cfg?.value), {
      userRequests24h: userCount,
      spendTodayMicro: today._sum.estCostMicro ?? null,
      spendMonthMicro: monthSum._sum.estCostMicro ?? null,
    });
  } catch {
    return { ok: true };
  }
}
