import { NextResponse } from "next/server";
import { effectiveDoors, WHOP_PLANS, whopConfig } from "@/lib/server/payments/whop/config";
import { whopSwitches } from "@/lib/server/whop/oauth";

/* GET /api/payments/whop/offers — whether paying with Whop is open, and the plan versions it would sell (no ids, no secrets) */
export const dynamic = "force-dynamic";

export async function GET() {
  const c = whopConfig();
  const doors = effectiveDoors(c, await whopSwitches());
  return NextResponse.json(
    {
      open: doors.checkout,
      environment: c.environment,
      plans: WHOP_PLANS.map((p) => ({ key: p.key, version: p.version, label: p.label, priceMinor: p.priceMinor, currency: p.currency, creditsPerPeriod: p.creditsPerPeriod, periodDays: p.periodDays })),
    },
    { headers: { "cache-control": "no-store" } }
  );
}
