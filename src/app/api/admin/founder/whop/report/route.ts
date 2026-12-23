import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { WHOP_PLANS, whopConfig } from "@/lib/server/payments/whop/config";
import { whopReport, type RUsage } from "@/lib/server/payments/whop/report-core";
import { whopTablesPresent } from "@/lib/server/payments/whop/prisma-store";

/* GET /api/admin/founder/whop/report?days=30 — per-member Whop finances for the founder (Google session only; others get 404).
   Revenue, Whop fees, refunds and net per currency; credits granted, taken back and consumed; recorded (and flagged estimated) AI cost;
   margin when REPORT_EUR_PER_USD is set; MRR, retention and conversion. Accounts appear by internal id only. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  if (!(await whopTablesPresent())) return NextResponse.json({ error: "The Whop tables are not installed yet." }, { status: 503, headers: H });
  const c = whopConfig();
  const days = Math.max(1, Math.min(365, Number(new URL(req.url).searchParams.get("days")) || 30));
  const since = new Date(Date.now() - days * 864e5);
  const [members, payments, checkoutsCreated, checkoutsCompleted, linked] = await Promise.all([
    D.whopMembership.findMany({ where: { environment: c.environment }, select: { membershipId: true, userId: true, whopUserId: true, planKey: true, status: true, cancelAtPeriodEnd: true, createdAt: true } }),
    D.whopPayment.findMany({ where: { environment: c.environment }, select: { paymentId: true, membershipId: true, userId: true, currency: true, amountMinor: true, feeMinor: true, refundedMinor: true, creditsGranted: true, creditsRecovered: true, verdict: true, status: true, billingReason: true, paidAt: true } }),
    D.whopCheckout.count({ where: { environment: c.environment, createdAt: { gte: since } } }),
    D.whopCheckout.count({ where: { environment: c.environment, createdAt: { gte: since }, status: "completed" } }),
    D.externalIdentity.count({ where: { provider: "whop" } }),
  ]);
  const userIds = [...new Set(members.map((m: { userId: string | null }) => m.userId).filter(Boolean))] as string[];
  const usage: Record<string, RUsage> = {};
  if (userIds.length) {
    const spends = await db.creditLedger.findMany({ where: { userId: { in: userIds }, createdAt: { gte: since }, creditsDeducted: { lt: 0 }, actionType: { notIn: ["CREDIT_EXPIRY", "REFUND_RECOVERY"] } }, select: { userId: true, creditsDeducted: true, rawCostUsd: true } });
    for (const s of spends) {
      const u = (usage[s.userId] ??= { creditsSpent: 0, recordedCostUsd: 0, uncostedCredits: 0 });
      u.creditsSpent += -s.creditsDeducted;
      if (typeof s.rawCostUsd === "number") u.recordedCostUsd += s.rawCostUsd;
      else u.uncostedCredits += -s.creditsDeducted;
    }
  }
  const rate = Number(process.env.REPORT_EUR_PER_USD);
  const report = whopReport({ members, payments, usage, plans: WHOP_PLANS, checkouts: { created: checkoutsCreated, completed: checkoutsCompleted }, linkedWhopAccounts: linked, eurPerUsd: Number.isFinite(rate) && rate > 0 ? rate : null });
  return NextResponse.json({ environment: c.environment, days, ...report }, { headers: H });
}
