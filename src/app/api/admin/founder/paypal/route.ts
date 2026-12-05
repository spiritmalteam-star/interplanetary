import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { paypalConfig, paypalStatus } from "@/lib/server/payments/paypal/config";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paypalTablesPresent } from "@/lib/server/payments/paypal/prisma-store";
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
    connection,
    webhookUrl: "/api/webhooks/paypal",
  }, { headers: H });
}
