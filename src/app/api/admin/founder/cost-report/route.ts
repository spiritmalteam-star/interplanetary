import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { NEW_CREDIT_MICRO_USD, OLD_CREDIT_MICRO_USD, PRICE_MULTIPLIER } from "@/lib/suggested-prices";

/* GET /api/admin/founder/cost-report?days=7 — THE MEASURING GLASS (founder only, 404 to everyone else).
   Per operation over the window: how many calls, how many carried a measurable provider cost (tokens reported AND a price in
   the book), what the providers cost, what 2x would charge, and what the fixed prices charge today — so the switch to
   "2x real cost" is decided on measured numbers. Read-only: nothing here moves a credit. */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 7));
  const since = new Date(Date.now() - days * 86_400_000);
  try {
    const [all, priced, models] = await Promise.all([
      db.usageEvent.groupBy({ by: ["operation"], where: { createdAt: { gte: since } }, _count: { _all: true }, _sum: { creditsCharged: true } }),
      db.usageEvent.groupBy({ by: ["operation"], where: { createdAt: { gte: since }, estCostMicro: { not: null } }, _count: { _all: true }, _sum: { estCostMicro: true } }),
      db.usageEvent.groupBy({ by: ["provider", "model"], where: { createdAt: { gte: since } }, _count: { _all: true }, _sum: { estCostMicro: true } }),
    ]);
    const p = new Map(priced.map((r) => [r.operation, r]));
    const rows = all
      .map((r) => {
        const q = p.get(r.operation);
        const costMicro = q?._sum.estCostMicro ?? 0;
        const pricedCalls = q?._count._all ?? 0;
        const chargedNowCredits = r._sum.creditsCharged ?? 0;
        return {
          operation: r.operation,
          calls: r._count._all,
          pricedCalls,
          providerCostUsd: costMicro / 1e6,
          price2xUsd: (costMicro * PRICE_MULTIPLIER) / 1e6,
          /* what 2x would be in the NEW credits (1 credit = $0.001), for the priced calls */
          price2xNewCredits: Math.round((costMicro * PRICE_MULTIPLIER) / NEW_CREDIT_MICRO_USD),
          /* what the fixed prices charged, in today's credits and in dollars ($0.10 a credit) */
          chargedNowCredits,
          chargedNowUsd: (chargedNowCredits * OLD_CREDIT_MICRO_USD) / 1e6,
        };
      })
      .sort((a, b) => b.calls - a.calls);
    const totals = rows.reduce(
      (t, r) => ({
        calls: t.calls + r.calls,
        pricedCalls: t.pricedCalls + r.pricedCalls,
        providerCostUsd: t.providerCostUsd + r.providerCostUsd,
        price2xUsd: t.price2xUsd + r.price2xUsd,
        chargedNowUsd: t.chargedNowUsd + r.chargedNowUsd,
      }),
      { calls: 0, pricedCalls: 0, providerCostUsd: 0, price2xUsd: 0, chargedNowUsd: 0 }
    );
    return NextResponse.json(
      {
        days,
        rows,
        totals,
        models: models
          .map((m) => ({ provider: m.provider, model: m.model, calls: m._count._all, providerCostUsd: (m._sum.estCostMicro ?? 0) / 1e6 }))
          .sort((a, b) => b.calls - a.calls)
          .slice(0, 30),
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[founder/cost-report]", err instanceof Error ? err.message.slice(0, 160) : "unknown");
    return NextResponse.json({ error: "The report could not be read just now." }, { status: 500, headers: NO_STORE });
  }
}
