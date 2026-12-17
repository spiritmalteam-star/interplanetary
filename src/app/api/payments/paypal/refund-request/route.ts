import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionUser } from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { db } from "@/lib/db";
import { parseMinor } from "@/lib/server/payments/paypal/money";
import { paypalTablesPresent } from "@/lib/server/payments/paypal/prisma-store";
import { quoteForLedger } from "@/lib/server/payments/refund-quote";

/* POST /api/payments/paypal/refund-request { ledgerId, amount?: "2.50", reason? }
   A REQUEST only — the founder decides. Never open to anyone but the owner of that purchase.
   THE REFUND POLICY (founder, 2026-12-17, refund-policy.ts): within the window only, only for the credits still unused,
   minus the processor's fee that PayPal keeps — used credits are never paid back.
   GET ?ledgerId= — what may be asked for this purchase, and why not if nothing. */
export const dynamic = "force-dynamic";
/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

const REFUSAL = {
  window_closed: "The refund window for this purchase has closed.",
  all_used: "The credits of this purchase have been used, so it cannot be refunded.",
  below_fee: "The unused credits left are worth less than the payment fee PayPal keeps, so there is nothing to refund.",
  nothing_left: "This purchase has already been refunded.",
} as const;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const id = req.nextUrl.searchParams.get("ledgerId");
  if (!id || !(await paypalTablesPresent())) return NextResponse.json({ error: "Say which purchase." }, { status: 400 });
  const row = await D.paymentLedger.findUnique({ where: { id } });
  if (!row || row.userId !== user.id || row.provider !== "paypal") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const q = await quoteForLedger(row);
  return NextResponse.json({ quote: q, currency: row.currency, message: q.ok ? null : REFUSAL[q.reason ?? "nothing_left"] }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const gate = await rateLimitShared(`paypal-refund:${requestIp(req)}`, GATES.password);
  if (!gate.ok) return NextResponse.json({ error: "One moment." }, { status: 429 });
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { ledgerId?: string; amount?: string; reason?: string } | null;
  if (!body?.ledgerId) return NextResponse.json({ error: "Say which purchase." }, { status: 400 });
  if (!(await paypalTablesPresent())) return NextResponse.json({ error: "Refund requests are not open yet." }, { status: 503 });

  const row = await D.paymentLedger.findUnique({ where: { id: body.ledgerId } });
  if (!row || row.userId !== user.id || row.provider !== "paypal" || !["captured", "partially_refunded"].includes(row.status)) return NextResponse.json({ error: "That purchase cannot be refunded here." }, { status: 404 });
  const cap = await D.paypalCapture.findUnique({ where: { ledgerId: row.id } });
  if (!cap) return NextResponse.json({ error: "This purchase has no verified capture to refund." }, { status: 409 });

  const q = await quoteForLedger(row);
  if (!q.ok) return NextResponse.json({ error: REFUSAL[q.reason ?? "nothing_left"], code: q.reason, quote: q }, { status: 400 });
  const left = q.maxMinor;
  const asked = body.amount ? parseMinor(String(body.amount), row.currency) : left;
  if (asked === null || asked <= 0 || asked > left) return NextResponse.json({ error: "That amount is not available to refund.", maxMinor: left, quote: q }, { status: 400 });

  const created = await D.paypalRefund.create({ data: { ledgerId: row.id, userId: user.id, captureId: cap.captureId, amountMinor: asked, currency: row.currency, status: "requested", idempotencyKey: randomUUID(), reason: String(body.reason ?? "").slice(0, 300) || null } });
  return NextResponse.json({ ok: true, id: created.id, status: "requested" });
}
