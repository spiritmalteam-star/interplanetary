import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { paypalConfig, paypalStatus } from "@/lib/server/payments/paypal/config";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paypalTablesPresent, prismaPlanStore } from "@/lib/server/payments/paypal/prisma-store";
import { approvePlan, provisionPlan } from "@/lib/server/payments/paypal/plans";
import { getSessionUser } from "@/lib/server/access";
import { PROPOSED_PLANS } from "@/lib/server/payments/paypal/subscriptions";

/* GET /api/admin/founder/paypal — what is set (never its value), the proposed plans, whether the tables exist.
   ?test=1 performs ONE read-only credential check (an OAuth token request); no charge, no refund, nothing written.
   Founder-only; everyone else sees the same 404 a missing page gives. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const cfg = paypalConfig();
  const test = new URL(req.url).searchParams.get("test") === "1";
  const connection = test ? (cfg.clientId && cfg.clientSecret ? await new PaypalClient(cfg).testConnection() : { ok: false, error: "credentials missing" }) : null;
  return NextResponse.json({
    status: paypalStatus(cfg),
    tablesInstalled: await paypalTablesPresent(),
    plans: PROPOSED_PLANS.map((p) => ({ ...p, note: "proposal — not sellable until approved" })),
    approved: (await paypalTablesPresent()) ? await prismaPlanStore().list().catch(() => []) : [],
    connection,
    webhookUrl: "/api/webhooks/paypal",
  }, { headers: H });
}

/* POST { action: "approve", key, priceMinor?, creditsPerPeriod? } | { action: "provision", key, version } — the founder alone approves a version and
   provisions it with PayPal. Approval creates a NEW immutable version; it never edits an agreed one. Neither opens sales: that needs the memberships switch. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  if (!(await paypalTablesPresent())) return NextResponse.json({ error: "The PayPal tables are not installed yet." }, { status: 409, headers: H });
  const body = (await req.json().catch(() => null)) as { action?: string; key?: string; version?: number; priceMinor?: number; creditsPerPeriod?: number } | null;
  if (!body || typeof body.key !== "string") return NextResponse.json({ error: "Bad request." }, { status: 400, headers: H });
  const actor = (await getSessionUser(req))?.email ?? "founder";
  const store = prismaPlanStore();
  if (body.action === "approve") {
    const r = await approvePlan(store, { key: body.key, priceMinor: body.priceMinor, creditsPerPeriod: body.creditsPerPeriod }, actor);
    return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: H });
  }
  if (body.action === "provision" && Number.isInteger(body.version)) {
    const cfg = paypalConfig();
    if (!cfg.ready) return NextResponse.json({ error: "PayPal credentials are not complete.", missing: cfg.missing }, { status: 409, headers: H });
    const r = await provisionPlan(store, new PaypalClient(cfg), body.key, body.version as number);
    return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: H });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
}
