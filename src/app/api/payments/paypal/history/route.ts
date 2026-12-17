import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { db } from "@/lib/db";
import { paypalTablesPresent } from "@/lib/server/payments/paypal/prisma-store";
import { sweepOpenPurchases } from "@/lib/server/payments/confirm";
import { paymentsMode } from "@/lib/server/payments/mode";

/* GET — the person's own PayPal purchases, refund requests and memberships. Nothing of anyone else's. */
export const dynamic = "force-dynamic";
export const maxDuration = 30;
/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  /* SELF-HEALING: a payment of this person's left open (tab closed after paying, a PayPal review that cleared) is asked
     again before the list is shown — so what they see is the truth, and money that landed is always credited */
  if (paymentsMode() !== "off") {
    await Promise.race([
      sweepOpenPurchases({ userId: user.id, limit: 3 }).catch((e) => console.error("[paypal/history] sweep:", e instanceof Error ? e.message : e)),
      new Promise((r) => setTimeout(r, 12_000)),
    ]);
  }
  const purchases = await D.paymentLedger.findMany({ where: { userId: user.id, provider: "paypal" }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, kind: true, sku: true, amountCents: true, currency: true, coinsCredited: true, status: true, createdAt: true } }).then((rows: { status: string }[]) => rows.filter((r) => r.status !== "created"));
  if (!(await paypalTablesPresent())) return NextResponse.json({ purchases, refunds: [], subscriptions: [] }, { headers: { "cache-control": "private, no-store" } });
  const [refunds, subscriptions] = await Promise.all([
    D.paypalRefund.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, ledgerId: true, amountMinor: true, currency: true, status: true, createdAt: true } }),
    D.paypalSubscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, planKey: true, priceMinor: true, currency: true, status: true, cancelAtPeriodEnd: true, currentPeriodEnd: true } }),
  ]);
  return NextResponse.json({ purchases, refunds, subscriptions }, { headers: { "cache-control": "private, no-store" } });
}
