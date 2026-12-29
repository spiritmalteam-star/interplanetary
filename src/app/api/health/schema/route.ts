import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/* SCHEMA WITNESS — does the live database actually carry each migration?
   One cheap existence probe per migration, booleans only: no rows, no
   counts, no secrets. Cached 60s so it can never become a load vector. */
export const dynamic = "force-dynamic";

type Probe = [string, () => Promise<unknown>];
const probes: Probe[] = [
  ["1_usage_request_trace", () => db.usageEvent.findFirst({ select: { requestId: true, attempts: true } })],
  ["2_music_jobs_payment_ledger", () => Promise.all([db.musicGenerationJob.findFirst({ select: { id: true } }), db.paymentLedger.findFirst({ select: { id: true } })])],
  ["3_intelligence_accounting", () => Promise.all([db.usageEvent.findFirst({ select: { tokensSource: true, estCostMicro: true } }), db.providerPriceVersion.findFirst({ select: { id: true } })])],
  ["4_credit_reservations", () => db.creditReservation.findFirst({ select: { id: true } })],
  ["5_shqip_linguistic_repositories", () => Promise.all([db.shqipEntry.findFirst({ select: { id: true } }), db.shqipEvalCase.findFirst({ select: { id: true } })])],
  ["6_payment_events", () => db.paymentEvent.findFirst({ select: { id: true } })],
  ["8_perf_sessions", () => db.perfSession.findFirst({ select: { id: true } })],
  ["spend_ledger", () => Promise.all([db.spendDay.findFirst({ select: { day: true } }), db.spendEntry.findFirst({ select: { id: true } }), db.providerBill.findFirst({ select: { id: true } })])],
  ["9_shadow_pricing", () => db.usageEvent.findFirst({ select: { priceMicroUsd: true, shadowMicroCredits: true, mechanism: true } })],
  ["7_reconciliation", () => Promise.all([db.paymentFee.findFirst({ select: { id: true } }), db.refundReconciliation.findFirst({ select: { id: true } })])],
];

let cache: { at: number; body: unknown } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.at < 60_000) {
    return NextResponse.json(cache.body, { headers: { "Cache-Control": "no-store" } });
  }
  const migrations: Record<string, boolean> = {};
  for (const [name, run] of probes) {
    try {
      await run();
      migrations[name] = true;
    } catch {
      migrations[name] = false;
    }
  }
  const body = {
    ok: Object.values(migrations).every(Boolean),
    commit: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 8) || null,
    migrations,
  };
  cache = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
