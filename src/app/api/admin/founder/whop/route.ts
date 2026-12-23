import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { isAdminRequest } from "@/lib/server/admin";
import { whopConfig, whopStatus } from "@/lib/server/payments/whop/config";
import { engineConfig, handleWhopEvent, syncMembership, syncPayment, type WhopEventIn } from "@/lib/server/payments/whop/engine";
import { whopApi } from "@/lib/server/payments/whop/client";
import { prismaWhopStore, whopTablesPresent } from "@/lib/server/payments/whop/prisma-store";
import { forgetWhopSwitches, whopDoors, whopSwitches } from "@/lib/server/whop/oauth";

/* GET  /api/admin/founder/whop — the founder's Whop desk: what is set (names, never values), the doors, webhook health, members by tier,
        money by currency (gross, Whop's fees, net, refunds), credits issued and taken back, items to review, and PayPal + Whop side by side
        (from the one purchase ledger, so nothing is counted twice).
   POST { action: "switches", authOff?, checkoutOff? } — emergency CLOSE (never opens what the env keeps shut)
        { action: "reconcile", id } — read a mem_/pay_ again from Whop and settle it (idempotent)
        { action: "retry", webhookId } — run a failed event again (idempotent)
        { action: "resolve", reviewId } — mark a review item seen
   Founder only (a Google session of the bound founder); everyone else gets 404. Every action is audited. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function sumBy(rows: { currency: string; v: number }[]) {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.currency] = (out[r.currency] ?? 0) + (r.v ?? 0);
  return out;
}

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const c = whopConfig();
  const switches = await whopSwitches();
  const base = { status: whopStatus(c), doors: await whopDoors(c).then(({ auth, memberships, checkout, tables }) => ({ auth, memberships, checkout, tables })), switches: switches ?? {}, urls: { callback: "/api/auth/whop/callback", webhook: "/api/webhooks/whop" } };
  if (!(await whopTablesPresent())) return NextResponse.json({ ...base, tablesInstalled: false }, { headers: H });
  const since = new Date(Date.now() - 30 * 864e5);
  const [events, failed, lastEvent, members, payments, reviews, unclaimed, ledger] = await Promise.all([
    D.whopWebhookEvent.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    D.whopWebhookEvent.findMany({ where: { status: "failed" }, orderBy: { updatedAt: "desc" }, take: 20, select: { webhookId: true, type: true, note: true, attempts: true, updatedAt: true } }),
    D.whopWebhookEvent.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true, type: true } }),
    D.whopMembership.findMany({ select: { planKey: true, status: true, cancelAtPeriodEnd: true, userId: true } }),
    D.whopPayment.findMany({ select: { currency: true, amountMinor: true, feeMinor: true, refundedMinor: true, creditsGranted: true, creditsRecovered: true, verdict: true, status: true, billingReason: true, disputed: true, substatus: true } }),
    D.whopReview.findMany({ where: { resolved: false }, orderBy: { createdAt: "desc" }, take: 30 }),
    D.whopPayment.count({ where: { verdict: "awaiting_claim" } }),
    D.paymentLedger.findMany({ where: { kind: "membership", provider: { in: ["paypal", "whop"] }, status: { in: ["captured", "partially_refunded", "refunded", "reversed", "disputed"] } }, select: { provider: true, currency: true, amountCents: true, coinsCredited: true, status: true } }),
  ]);
  const paid = payments.filter((p: any) => p.status === "paid"); // eslint-disable-line @typescript-eslint/no-explicit-any
  const byTier: Record<string, number> = {};
  for (const m of members) if (m.status === "active" || m.status === "trialing") byTier[m.planKey] = (byTier[m.planKey] ?? 0) + 1;
  const combined: Record<string, Record<string, { gross: number; credits: number; count: number }>> = {};
  for (const l of ledger) {
    const p = (combined[l.provider] ??= {});
    const x = (p[l.currency] ??= { gross: 0, credits: 0, count: 0 });
    x.gross += l.amountCents; x.credits += l.coinsCredited; x.count += 1;
  }
  return NextResponse.json({
    ...base,
    tablesInstalled: true,
    webhook: { last: lastEvent, byStatus: Object.fromEntries(events.map((e: any) => [e.status, e._count._all])), failed }, // eslint-disable-line @typescript-eslint/no-explicit-any
    members: {
      byTier,
      scheduledCancellations: members.filter((m: any) => m.cancelAtPeriodEnd && (m.status === "active" || m.status === "trialing")).length, // eslint-disable-line @typescript-eslint/no-explicit-any
      ended: members.filter((m: any) => m.status === "canceled" || m.status === "expired").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      pastDue: members.filter((m: any) => m.status === "past_due").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      unclaimed: members.filter((m: any) => !m.userId).length, // eslint-disable-line @typescript-eslint/no-explicit-any
    },
    money: {
      gross: await sumBy(paid.map((p: any) => ({ currency: p.currency, v: p.amountMinor }))), // eslint-disable-line @typescript-eslint/no-explicit-any
      fees: await sumBy(paid.map((p: any) => ({ currency: p.currency, v: p.feeMinor ?? 0 }))), // eslint-disable-line @typescript-eslint/no-explicit-any
      refunded: await sumBy(paid.map((p: any) => ({ currency: p.currency, v: p.refundedMinor }))), // eslint-disable-line @typescript-eslint/no-explicit-any
      renewals: paid.filter((p: any) => p.billingReason === "subscription_cycle").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      failedPayments: payments.filter((p: any) => p.verdict === "not_paid").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      disputes: payments.filter((p: any) => p.disputed || p.substatus === "dispute_lost").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      inReview: payments.filter((p: any) => p.verdict === "review").length, // eslint-disable-line @typescript-eslint/no-explicit-any
      awaitingClaim: unclaimed,
    },
    credits: { issued: payments.reduce((a: number, p: any) => a + p.creditsGranted, 0), recovered: payments.reduce((a: number, p: any) => a + p.creditsRecovered, 0) }, // eslint-disable-line @typescript-eslint/no-explicit-any
    combined,
    reviews,
    note: "Net = gross − Whop fees − refunds, per currency (never converted). AI cost and margin: see the Cost report, which already reads the whole house's provider spend.",
  }, { headers: H });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const actor = (await getSessionUser(req))?.email ?? "founder";
  const body = (await req.json().catch(() => null)) as { action?: string; authOff?: boolean; checkoutOff?: boolean; id?: string; webhookId?: string; reviewId?: string } | null;
  const c = whopConfig();
  const audit = (kind: string, extra: Record<string, unknown>) =>
    db.systemEvent.create({ data: { eventId: `whop:founder:${kind}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, type: `whop.founder.${kind}`, actorType: "admin", actorId: actor, source: "whop", correlationId: kind, payload: JSON.stringify(extra).slice(0, 2000), deliveredAt: new Date() } }).catch(() => undefined);
  if (body?.action === "switches") {
    const value = { authOff: body.authOff === true, checkoutOff: body.checkoutOff === true };
    await db.platformConfig.upsert({ where: { key: "whop_switches" }, create: { key: "whop_switches", value, updatedBy: actor }, update: { value, updatedBy: actor } });
    forgetWhopSwitches();
    await audit("switches", value);
    return NextResponse.json({ ok: true, switches: value }, { headers: H });
  }
  if (!(await whopTablesPresent())) return NextResponse.json({ error: "Tables not installed." }, { status: 503, headers: H });
  if (!c.apiKey) return NextResponse.json({ error: "WHOP_API_KEY is not set." }, { status: 503, headers: H });
  const store = prismaWhopStore();
  const api = whopApi(c);
  try {
    if (body?.action === "reconcile" && typeof body.id === "string") {
      const out = /^mem_/.test(body.id) ? await syncMembership(store, api, engineConfig(c), body.id) : /^pay_/.test(body.id) ? await syncPayment(store, api, engineConfig(c), body.id) : null;
      await audit("reconcile", { id: body.id });
      return out ? NextResponse.json({ ok: true, out }, { headers: H }) : NextResponse.json({ error: "Give a mem_ or pay_ id." }, { status: 400, headers: H });
    }
    if (body?.action === "retry" && typeof body.webhookId === "string") {
      const ev = await D.whopWebhookEvent.findUnique({ where: { webhookId: body.webhookId } });
      if (!ev || ev.status !== "failed") return NextResponse.json({ error: "Only a failed event can be retried." }, { status: 400, headers: H });
      const out = await handleWhopEvent(store, api, engineConfig(c), { ...(ev.payload as WhopEventIn), id: ev.webhookId });
      await audit("retry", { webhookId: body.webhookId, out });
      return NextResponse.json({ ok: true, out }, { headers: H });
    }
    if (body?.action === "resolve" && typeof body.reviewId === "string") {
      await D.whopReview.update({ where: { id: body.reviewId }, data: { resolved: true } });
      await audit("resolve", { reviewId: body.reviewId });
      return NextResponse.json({ ok: true }, { headers: H });
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message.slice(0, 160) : "failed" }, { status: 502, headers: H });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
}
