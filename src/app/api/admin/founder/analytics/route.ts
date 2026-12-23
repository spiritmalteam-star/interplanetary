import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { siteAnalytics } from "@/lib/server/site-analytics";

/* GET /api/admin/founder/analytics?days=1|7|30|90 — the house's visits for the founder only (Google session of the bound founder;
   everyone else gets 404). Aggregates from Vercel Web Analytics: no visitor is identified. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  try {
    return NextResponse.json(await siteAnalytics(req.nextUrl.searchParams.get("days")), { headers: H });
  } catch (e) {
    console.error("[founder/analytics]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Vercel did not answer. Try again in a moment." }, { status: 502, headers: H });
  }
}
