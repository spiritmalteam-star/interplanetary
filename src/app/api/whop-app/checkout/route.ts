import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { planByKey, whopConfig } from "@/lib/server/payments/whop/config";
import { createCheckout } from "@/lib/server/payments/whop/client";
import { activeMembershipAnywhere } from "@/lib/server/payments/whop/gate";
import { whopDoors } from "@/lib/server/whop/oauth";
import { whopViewer } from "@/lib/server/whop/app";

/* POST { plan, consent } — Explore memberships inside the Whop app. The server makes the checkout configuration; the app opens Whop's own
   payment modal with it (iframe SDK inAppPurchase). Closed unless the checkout door is open (which needs sign-in AND membership fulfilment
   ready first). Credits and access arrive ONLY from Whop's verified webhook. A viewer whose Whop account is linked gets the server's
   correlation; an unlinked buyer's membership waits, unclaimed, until they continue with Whop on reflectme.space (then credited once). */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function POST(req: NextRequest) {
  const c = whopConfig();
  if (!c.appEnabled) return NextResponse.json({ error: "The ReflectMe app is not open yet." }, { status: 503, headers: H });
  const v = whopViewer(req.headers);
  if (!v.ok) return NextResponse.json({ error: "Open ReflectMe inside Whop." }, { status: 401, headers: H });
  if (!(await whopDoors(c)).checkout) return NextResponse.json({ error: "Paying with Whop is not open yet.", code: "closed" }, { status: 503, headers: H });
  /* the Whop sandbox on the live site: never opened from the app (test on a preview) */
  if (c.environment !== "production" && process.env.VERCEL_ENV === "production") return NextResponse.json({ error: "Purchases open very soon." }, { status: 403, headers: H });
  const body = (await req.json().catch(() => null)) as { plan?: string; consent?: boolean } | null;
  const pick = typeof body?.plan === "string" ? planByKey(c, body.plan) : null;
  if (!pick) return NextResponse.json({ error: "Choose a membership." }, { status: 400, headers: H });
  if (body?.consent !== true) return NextResponse.json({ error: "Please accept the terms first." }, { status: 400, headers: H });
  const live = await D.whopMembership.count({ where: { whopUserId: v.whopUserId, status: { in: ["active", "trialing", "past_due"] } } }).catch(() => 0);
  const ident = await D.externalIdentity.findUnique({ where: { provider_subject: { provider: "whop", subject: v.whopUserId } } }).catch(() => null);
  const userId: string | null = ident?.userId ?? null;
  if (live > 0 || (userId && (await activeMembershipAnywhere(userId)))) return NextResponse.json({ error: "You already have a membership. Manage it here or in your profile.", code: "already_member" }, { status: 409, headers: H });
  const correlationId = `rmc_${randomBytes(12).toString("hex")}`;
  if (userId) await D.whopCheckout.create({ data: { correlationId, userId, planKey: pick.plan.key, planVersion: pick.plan.version, planId: pick.planId, environment: c.environment } });
  try {
    const r = await createCheckout(c, { planId: pick.planId, correlationId, userId: userId ?? "", planKey: pick.plan.key, redirectUrl: "https://www.reflectme.space/" });
    if (!r.id) throw new Error("no checkout id");
    if (userId) await D.whopCheckout.update({ where: { correlationId }, data: { checkoutConfigId: r.id } }).catch(() => undefined);
    return NextResponse.json({ ok: true, planId: pick.planId, checkoutId: r.id }, { headers: H });
  } catch (e) {
    console.error("[whop-app/checkout]", e instanceof Error ? e.message.slice(0, 160) : e);
    return NextResponse.json({ error: "Whop did not open the checkout; nothing was charged." }, { status: 502, headers: H });
  }
}
