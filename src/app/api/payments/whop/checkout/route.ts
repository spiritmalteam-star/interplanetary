import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { planByKey } from "@/lib/server/payments/whop/config";
import { activeMembershipAnywhere, whopCheckoutGate } from "@/lib/server/payments/whop/gate";
import { createCheckout } from "@/lib/server/payments/whop/client";
import { whopTablesPresent } from "@/lib/server/payments/whop/prisma-store";
import { publicOrigin, safeReturnPath } from "@/app/api/auth/google/callback/route";

/* POST { plan, consent, next? } — FLOW B: the member chose a plan on ReflectMe and pressed Pay with Whop.
   The server makes the checkout (our correlation id rides Whop's metadata); the browser only gets Whop's purchase address.
   Access and credits arrive ONLY from Whop's verified webhook — never from the return to our site. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/* a small per-account brake on checkout creation */
const recent = new Map<string, number[]>();
function tooMany(userId: string): boolean {
  const now = Date.now();
  const list = (recent.get(userId) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  recent.set(userId, list);
  return list.length > 6;
}

export async function POST(req: NextRequest) {
  const g = await whopCheckoutGate(req);
  if (!g.ok) return NextResponse.json({ error: g.error, code: g.code }, { status: g.status, headers: H });
  /* CSRF: a state-changing call must come from our own pages */
  const from = req.headers.get("origin");
  if (from && new URL(from).host !== req.nextUrl.host && new URL(from).host !== new URL(publicOrigin(req.nextUrl.origin)).host) return NextResponse.json({ error: "Refused." }, { status: 403, headers: H });
  const body = (await req.json().catch(() => null)) as { plan?: string; consent?: boolean; next?: string } | null;
  const pick = body && typeof body.plan === "string" ? planByKey(g.c, body.plan) : null;
  if (!pick) return NextResponse.json({ error: "Choose a membership." }, { status: 400, headers: H });
  if (body?.consent !== true) return NextResponse.json({ error: "Please accept the terms first." }, { status: 400, headers: H });
  if (!(await whopTablesPresent())) return NextResponse.json({ error: "Paying with Whop is not open yet." }, { status: 503, headers: H });
  if (tooMany(g.user.id)) return NextResponse.json({ error: "Please wait a few minutes and try again." }, { status: 429, headers: H });
  const already = await activeMembershipAnywhere(g.user.id);
  if (already) return NextResponse.json({ error: already === "paypal" ? "You already have a membership with PayPal. Manage it in your profile." : "You already have a membership with Whop. Manage it in your profile.", code: "already_member" }, { status: 409, headers: H });

  const correlationId = `rmc_${randomBytes(12).toString("hex")}`;
  const back = safeReturnPath(body?.next) ?? "/";
  const origin = publicOrigin(req.nextUrl.origin);
  const redirectUrl = `${origin}${back}${back.includes("?") ? "&" : "?"}whop=return&c=${correlationId}`;
  await D.whopCheckout.create({ data: { correlationId, userId: g.user.id, planKey: pick.plan.key, planVersion: pick.plan.version, planId: pick.planId, environment: g.c.environment } });
  try {
    const r = await createCheckout(g.c, { planId: pick.planId, correlationId, userId: g.user.id, planKey: pick.plan.key, redirectUrl });
    if (!r.purchaseUrl || !/^https:\/\/([a-z0-9-]+\.)*whop\.com\//.test(r.purchaseUrl)) throw new Error("no purchase url");
    await D.whopCheckout.update({ where: { correlationId }, data: { checkoutConfigId: r.id || null } });
    return NextResponse.json({ ok: true, purchaseUrl: r.purchaseUrl, correlationId }, { headers: H });
  } catch (e) {
    console.error("[whop/checkout] not opened:", e instanceof Error ? e.message.slice(0, 160) : e);
    await D.whopCheckout.update({ where: { correlationId }, data: { status: "abandoned" } }).catch(() => undefined);
    return NextResponse.json({ error: "Whop did not open the checkout; nothing was charged." }, { status: 502, headers: H });
  }
}
