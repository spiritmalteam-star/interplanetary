import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { whopConfig, whopStatus } from "@/lib/server/payments/whop/config";
import { whopSdk } from "@/lib/server/payments/whop/client";
import { whopDoors } from "@/lib/server/whop/oauth";
import { accessLevelOf, isCompanyId } from "@/lib/server/whop/app-core";
import { whopViewer } from "@/lib/server/whop/app";

/* GET /api/whop-app/dashboard?companyId=biz_… — the dashboard view inside Whop, for admins of the Reflect Me business only (Whop's own
   access check says "admin"). Readiness, doors and member counts; no money, no personal data, no secrets (those stay in the founder's
   Control Center, which needs the founder's Google session). */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  const c = whopConfig();
  if (!c.appEnabled) return NextResponse.json({ error: "The ReflectMe app is not open yet." }, { status: 503, headers: H });
  const v = whopViewer(req.headers);
  if (!v.ok) return NextResponse.json({ error: "Open ReflectMe inside Whop." }, { status: 401, headers: H });
  const companyId = req.nextUrl.searchParams.get("companyId");
  if (!isCompanyId(companyId) || companyId !== c.accountId) return NextResponse.json({ error: "This dashboard belongs to the Reflect Me business." }, { status: 403, headers: H });
  if (!c.apiKey) return NextResponse.json({ error: "WHOP_API_KEY is not set." }, { status: 503, headers: H });
  let level = "no_access";
  try {
    level = accessLevelOf(await whopSdk(c).users.checkAccess({ id: v.whopUserId, resource_id: companyId }));
  } catch {
    return NextResponse.json({ error: "Whop could not confirm your access." }, { status: 502, headers: H });
  }
  if (level !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403, headers: H });
  const doors = await whopDoors(c);
  const st = whopStatus(c);
  const counts = doors.tables
    ? await Promise.all([
        D.whopMembership.groupBy({ by: ["planKey", "status"], where: { environment: c.environment }, _count: { _all: true } }),
        D.whopWebhookEvent.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true, type: true, status: true } }),
        D.whopWebhookEvent.count({ where: { status: "failed" } }),
        D.externalIdentity.count({ where: { provider: "whop" } }),
      ]).catch(() => null)
    : null;
  return NextResponse.json({
    environment: c.environment,
    doors: { signIn: doors.auth, memberships: doors.memberships, checkout: doors.checkout, tables: doors.tables },
    checkoutBlockedBy: st.checkoutBlockedBy,
    activationOrder: st.activationOrder,
    members: counts ? counts[0].map((g: any) => ({ plan: g.planKey, status: g.status, count: g._count._all })) : [], // eslint-disable-line @typescript-eslint/no-explicit-any
    webhook: counts ? { last: counts[1], failed: counts[2] } : null,
    linkedWhopAccounts: counts ? counts[3] : 0,
  }, { headers: H });
}
