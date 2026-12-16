import { NextRequest, NextResponse } from "next/server";
import { authenticate, balanceOf, pricingFor } from "@/lib/server/me-api/core";

/* GET /api/v1/balance — the key owner's credits and the rates in force (no charge) */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ error: { message: auth.message, code: auth.code } }, { status: auth.status });
  const [bal, api, mcp] = await Promise.all([balanceOf(auth.userId), pricingFor("api"), pricingFor("mcp")]);
  return NextResponse.json({ ...bal, credit_usd: 0.001, prices: { api: api.prices, mcp: mcp.prices } }, { headers: { "cache-control": "no-store" } });
}
