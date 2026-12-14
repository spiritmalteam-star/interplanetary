import { NextRequest, NextResponse } from "next/server";
import { paypalConfigLive } from "@/lib/server/payments/paypal/connect";
import { getSessionUser } from "@/lib/server/access";
import { db } from "@/lib/db";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paypalTablesPresent } from "@/lib/server/payments/paypal/prisma-store";

/* POST { subscriptionId } — cancel one's OWN membership. Never closed by the purchase switch.
   Access is kept through the paid period; no future allowance is granted after the cancel. */
export const dynamic = "force-dynamic";
/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { subscriptionId?: string } | null;
  const cfg = await paypalConfigLive();
  if (!cfg.ready || !(await paypalTablesPresent())) return NextResponse.json({ error: "Memberships are not open yet." }, { status: 503 });
  const sub = body?.subscriptionId ? await D.paypalSubscription.findUnique({ where: { id: body.subscriptionId } }) : null;
  if (!sub || sub.userId !== user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (sub.status === "cancelled" || sub.status === "expired") return NextResponse.json({ ok: true, status: sub.status });
  const r = await new PaypalClient(cfg).cancelSubscription(sub.providerSubId, "Cancelled by the member", `cancel-${sub.id}`);
  if (r.status !== 204 && r.status !== 200) return NextResponse.json({ error: "PayPal did not confirm the cancellation; nothing changed." }, { status: 502 });
  await D.paypalSubscription.update({ where: { id: sub.id }, data: { status: "cancelled", cancelAtPeriodEnd: true } });
  return NextResponse.json({ ok: true, status: "cancelled", accessUntil: sub.currentPeriodEnd ?? null });
}
