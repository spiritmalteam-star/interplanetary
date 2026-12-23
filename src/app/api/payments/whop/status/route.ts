import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";

/* GET /api/payments/whop/status?c=<correlation id> — what OUR records say after the return from Whop.
   "pending" until Whop's verified webhook lands; never a success the server has not seen. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: H });
  const c = req.nextUrl.searchParams.get("c") ?? "";
  if (!/^rmc_[a-f0-9]{24}$/.test(c)) return NextResponse.json({ error: "Unknown checkout." }, { status: 400, headers: H });
  const ck = await D.whopCheckout?.findUnique?.({ where: { correlationId: c } }).catch(() => null);
  if (!ck || ck.userId !== user.id) return NextResponse.json({ error: "Unknown checkout." }, { status: 404, headers: H });
  const mem = ck.membershipId ? await D.whopMembership.findUnique({ where: { membershipId: ck.membershipId } }) : null;
  const credited = mem ? await D.whopPayment.count({ where: { membershipId: mem.membershipId, verdict: "credited" } }) : 0;
  const state = !mem ? "pending" : mem.status === "active" || mem.status === "trialing" ? (credited > 0 ? "active" : "activating") : mem.status === "past_due" ? "action_required" : "ended";
  return NextResponse.json({ state, plan: ck.planKey }, { headers: H });
}
