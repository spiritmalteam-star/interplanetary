import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { paypalConfigLive, WEBHOOK_EVENTS } from "@/lib/server/payments/paypal/connect";
import { paypalStatus } from "@/lib/server/payments/paypal/config";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { paymentsMode, paypalAllowance } from "@/lib/server/payments/mode";
import { sweepOpenPurchases } from "@/lib/server/payments/confirm";

/* ------------------------------------------------------------------ */
/*  THE FOUNDER'S PAYMENTS MONITOR — one honest page before and after  */
/*  live: is every switch in agreement, is PayPal's webhook pointed at */
/*  the right address with the right events, did events arrive, what  */
/*  needs attention (pending, mismatched, disputed, stuck), and the   */
/*  audit trail. Names what is set, never a value. Founder-only.      */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>;

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const cfg = await paypalConfigLive();
  const status = paypalStatus(cfg);
  const v2 = paymentsMode();
  const allowance = paypalAllowance();
  const host = req.headers.get("x-forwarded-host") ?? new URL(req.url).host;
  const expectedUrl = `https://${host}/api/webhooks/paypal`;

  /* every switch must agree before a cent of live money moves */
  const checks: { ok: boolean; label: string; detail?: string }[] = [
    { ok: v2 !== "off", label: "Checkout switch (PAYMENTS_V2_MODE)", detail: v2 },
    { ok: v2 === "off" || v2 === cfg.mode, label: "PAYMENTS_V2_MODE and PAYPAL_MODE name the same world", detail: `${v2} / ${cfg.mode}` },
    { ok: cfg.missing.length === 0, label: "PayPal settings complete", detail: cfg.missing.length ? `missing: ${cfg.missing.join(", ")}` : "all set" },
    { ok: allowance.ok, label: "Top-up checkout can open", detail: allowance.ok ? "yes" : allowance.reason },
    { ok: cfg.mode === "sandbox" || process.env.PAYPAL_SANDBOX_OPEN !== "true", label: "Sandbox-for-everyone is off in live", detail: process.env.PAYPAL_SANDBOX_OPEN === "true" ? "PAYPAL_SANDBOX_OPEN=true" : "off" },
    { ok: cfg.mode === "sandbox" || !process.env.PAYPAL_CLIENT_ID || !!process.env.PAYPAL_LIVE_CLIENT_ID, label: "Live uses its own keys (PAYPAL_LIVE_*)", detail: process.env.PAYPAL_LIVE_CLIENT_ID ? "set" : cfg.mode === "live" ? "missing" : "not needed in sandbox" },
  ];

  /* the webhook as PayPal itself holds it */
  let webhook: { id: string | null; url: string | null; events: string[]; missingEvents: string[]; urlOk: boolean; error?: string } = { id: cfg.webhookId || null, url: null, events: [], missingEvents: [...WEBHOOK_EVENTS], urlOk: false };
  if (cfg.webhookId && cfg.clientId && cfg.clientSecret) {
    try {
      const r = await new PaypalClient(cfg).call<{ url?: string; event_types?: { name?: string }[] }>("GET", `/v1/notifications/webhooks/${encodeURIComponent(cfg.webhookId)}`);
      if (r.status === 200) {
        const events = (r.data.event_types ?? []).map((e) => e.name ?? "").filter(Boolean);
        const all = events.includes("*");
        webhook = { id: cfg.webhookId, url: r.data.url ?? null, events, missingEvents: all ? [] : WEBHOOK_EVENTS.filter((e) => !events.includes(e)), urlOk: r.data.url === expectedUrl };
      } else webhook.error = `PayPal answered ${r.status}`;
    } catch (e) {
      webhook.error = e instanceof Error ? e.message : "unreachable";
    }
  }
  checks.push({ ok: webhook.urlOk, label: "Webhook points at this site (no redirect)", detail: webhook.url ?? "not registered" });
  checks.push({ ok: webhook.missingEvents.length === 0, label: "Webhook listens to every needed event", detail: webhook.missingEvents.length ? `missing: ${webhook.missingEvents.join(", ")}` : "all" });

  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const since7 = new Date(Date.now() - 7 * 86_400_000);
  const [byStatus, attentionRows, lastEvent, failedEvents, eventsByType, audit, sandboxCredits] = await Promise.all([
    D.paymentLedger.groupBy({ by: ["status", "currency"], where: { provider: "paypal", createdAt: { gte: since30 } }, _count: { _all: true }, _sum: { amountCents: true, coinsCredited: true } }).catch(() => []),
    D.paymentLedger.findMany({
      where: {
        provider: "paypal",
        OR: [
          { status: { in: ["review", "pending", "disputed"] } },
          { status: "approved", createdAt: { lte: new Date(Date.now() - 15 * 60_000) } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, status: true, amountCents: true, currency: true, coinsCredited: true, createdAt: true, metadata: true, userId: true },
    }).catch(() => []),
    D.paypalEvent.findFirst({ orderBy: { createdAt: "desc" }, select: { eventType: true, status: true, createdAt: true } }).catch(() => null),
    D.paypalEvent.count({ where: { status: "failed", createdAt: { gte: since7 } } }).catch(() => null),
    D.paypalEvent.groupBy({ by: ["eventType", "status"], where: { createdAt: { gte: since7 } }, _count: { _all: true } }).catch(() => []),
    D.systemEvent.findMany({ where: { source: "payments" }, orderBy: { createdAt: "desc" }, take: 25, select: { type: true, correlationId: true, payload: true, createdAt: true } }).catch(() => []),
    /* credits bought with sandbox play money, inside this production database — the founder decides what to do with them before live */
    D.paymentLedger.findMany({ where: { provider: "paypal", status: "captured" }, select: { coinsCredited: true, metadata: true, userId: true } }).catch(() => []),
  ]);
  const sandboxRows = (sandboxCredits as { coinsCredited: number; metadata: { world?: string } | null; userId: string | null }[]).filter((r) => (r.metadata?.world ?? "sandbox") === "sandbox");

  return NextResponse.json(
    {
      world: cfg.mode,
      status,
      checks,
      readyForLive: cfg.mode === "live" && checks.every((c) => c.ok),
      webhook: { ...webhook, expectedUrl, lastEvent, failedEvents7d: failedEvents, eventsByType7d: eventsByType },
      purchases30d: (byStatus as any[]).map((r) => ({ status: r.status, currency: r.currency, count: r._count._all, amountMinor: r._sum.amountCents ?? 0, credits: r._sum.coinsCredited ?? 0 })),
      attention: (attentionRows as any[]).map((r) => ({
        id: r.id,
        status: r.status,
        amountMinor: r.amountCents,
        currency: r.currency,
        credits: r.coinsCredited,
        createdAt: r.createdAt,
        why: r.status === "review" ? "amount or currency differs from the price — check in PayPal before acting" : r.status === "pending" ? `PayPal holds the money${r.metadata?.pendingReason ? ` (${r.metadata.pendingReason})` : ""} — credits follow when it clears` : r.status === "disputed" ? "a buyer opened a dispute — answer it in PayPal's Resolution Center" : "approved but not yet confirmed — run the check",
        world: r.metadata?.world ?? "sandbox",
      })),
      sandboxCreditsInThisDatabase: { purchases: sandboxRows.length, credits: sandboxRows.reduce((a, r) => a + r.coinsCredited, 0), people: new Set(sandboxRows.map((r) => r.userId)).size },
      audit: (audit as any[]).map((a) => ({ type: a.type, ledgerId: a.correlationId, at: a.createdAt, detail: (() => { try { return JSON.parse(a.payload); } catch { return null; } })() })),
    },
    { headers: H }
  );
}

/* POST { action: "sweep" } — confirm every open purchase now (the same verified path as the webhook; never credits pending) */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const body = (await req.json().catch(() => null)) as { action?: string } | null;
  if (body?.action !== "sweep") return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
  const out = await sweepOpenPurchases({ limit: 20 });
  return NextResponse.json({ ok: true, ...out }, { headers: H });
}
