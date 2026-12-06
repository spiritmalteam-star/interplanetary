import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { paypalConfig, membershipsOpen } from "@/lib/server/payments/paypal/config";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paypalTablesPresent, prismaPlanStore } from "@/lib/server/payments/paypal/prisma-store";
import { startSubscription } from "@/lib/server/payments/paypal/plans";

/* POST { plan, consent } — begin a membership. Closed by the memberships switch; the member must see and accept the terms (amount, interval, credits,
   renewal, cancel anytime) — `consent: true` is that acceptance. Returns PayPal's approval address; credits arrive only after PayPal's own billing event. */
export const dynamic = "force-dynamic";
const MESSAGES = { consent: "Please accept the terms first.", not_sellable: "That membership is not open yet.", already_member: "You already have a membership.", provider_error: "PayPal did not open the approval; nothing was charged." } as const;

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const cfg = paypalConfig();
  if (!membershipsOpen(cfg) || !(await paypalTablesPresent())) return NextResponse.json({ error: "Memberships are not open yet." }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { plan?: string; consent?: boolean } | null;
  if (!body || typeof body.plan !== "string") return NextResponse.json({ error: "Choose a membership." }, { status: 400 });
  const r = await startSubscription(prismaPlanStore(), new PaypalClient(cfg), { userId: user.id, key: body.plan, origin: new URL(req.url).origin, consent: body.consent === true });
  if (!r.ok) return NextResponse.json({ error: MESSAGES[r.reason] }, { status: r.reason === "provider_error" ? 502 : r.reason === "already_member" ? 409 : 400 });
  return NextResponse.json({ ok: true, approvalUrl: r.approvalUrl });
}
