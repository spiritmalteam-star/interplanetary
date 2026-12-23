import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { WHOP_PLANS, whopConfig } from "@/lib/server/payments/whop/config";
import { manageUrlFor, setCancelAtPeriodEnd } from "@/lib/server/payments/whop/client";
import { publicOrigin } from "@/app/api/auth/google/callback/route";

/* GET  — the member's Whop membership(s) and payment history, from OUR records (never Whop's word through the browser).
   POST { action: "cancel" | "restore" | "portal", membershipId } — stop renewal at period end, reverse that, or open Whop's own manage page.
   Cancelling keeps access until the paid-through date; nothing here refunds, deletes or hides a record. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ memberships: [], payments: [] }, { headers: H });
  try {
    const [memberships, payments] = await Promise.all([
      D.whopMembership.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 10 }),
      D.whopPayment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    ]);
    return NextResponse.json({
      memberships: memberships.map((m: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        const plan = WHOP_PLANS.find((p) => p.key === m.planKey && p.version === m.planVersion);
        return { membershipId: m.membershipId, planKey: m.planKey, label: plan?.label ?? m.planKey, priceMinor: plan?.priceMinor ?? null, currency: plan?.currency ?? "EUR", creditsPerPeriod: plan?.creditsPerPeriod ?? null, periodDays: plan?.periodDays ?? 30, status: m.status, cancelAtPeriodEnd: m.cancelAtPeriodEnd, periodEnd: m.periodEnd, provider: "whop" };
      }),
      payments: payments.map((p: any) => ({ paymentId: p.paymentId, planKey: p.planKey, amountMinor: p.amountMinor, currency: p.currency, refundedMinor: p.refundedMinor, creditsGranted: p.creditsGranted, verdict: p.verdict, substatus: p.substatus, paidAt: p.paidAt ?? p.createdAt })), // eslint-disable-line @typescript-eslint/no-explicit-any
    }, { headers: H });
  } catch {
    return NextResponse.json({ memberships: [], payments: [] }, { headers: H });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: H });
  const from = req.headers.get("origin");
  if (from && new URL(from).host !== req.nextUrl.host && new URL(from).host !== new URL(publicOrigin(req.nextUrl.origin)).host) return NextResponse.json({ error: "Refused." }, { status: 403, headers: H });
  const body = (await req.json().catch(() => null)) as { action?: string; membershipId?: string } | null;
  const id = typeof body?.membershipId === "string" ? body.membershipId : "";
  const mem = /^mem_/.test(id) ? await D.whopMembership.findUnique({ where: { membershipId: id } }).catch(() => null) : null;
  /* the membership must be THIS account's own (our record decides, never the browser) */
  if (!mem || mem.userId !== user.id) return NextResponse.json({ error: "Membership not found." }, { status: 404, headers: H });
  const c = whopConfig();
  if (!c.apiKey) return NextResponse.json({ error: "Whop is not reachable right now. Try again soon." }, { status: 503, headers: H });
  try {
    if (body?.action === "portal") {
      const url = await manageUrlFor(c, id);
      return url ? NextResponse.json({ url }, { headers: H }) : NextResponse.json({ error: "Whop did not give a manage page. Open your Whop account to manage it." }, { status: 502, headers: H });
    }
    if (body?.action !== "cancel" && body?.action !== "restore") return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
    const m = await setCancelAtPeriodEnd(c, id, body.action === "cancel");
    /* only Whop's own answer is recorded; the webhook that follows confirms it again */
    await D.whopMembership.update({ where: { membershipId: id }, data: { cancelAtPeriodEnd: m.cancelAtPeriodEnd, status: m.status || mem.status, periodEnd: m.periodEnd ? new Date(m.periodEnd) : mem.periodEnd } });
    await db.systemEvent.create({ data: { eventId: `whop:manage:${body.action}:${id}:${Date.now()}`, type: `whop.member.${body.action}`, actorType: "user", actorId: user.id, source: "whop", correlationId: id, payload: JSON.stringify({ cancelAtPeriodEnd: m.cancelAtPeriodEnd }), deliveredAt: new Date() } }).catch(() => undefined);
    return NextResponse.json({ ok: true, cancelAtPeriodEnd: m.cancelAtPeriodEnd, accessUntil: m.periodEnd }, { headers: H });
  } catch (e) {
    console.error("[whop/manage]", e instanceof Error ? e.message.slice(0, 160) : e);
    return NextResponse.json({ error: "Whop did not confirm the change. Nothing was changed." }, { status: 502, headers: H });
  }
}
