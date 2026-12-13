import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSessionUser } from "@/lib/server/access";
import { GATES, requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { db } from "@/lib/db";
import { maxRefundable, parseMinor } from "@/lib/server/payments/paypal/money";
import { paypalTablesPresent, prismaRefundStore } from "@/lib/server/payments/paypal/prisma-store";

/* POST /api/payments/paypal/refund-request { ledgerId, amount?: "2.50", reason? }
   A REQUEST only — the founder decides. Never open to anyone but the owner of that purchase, never above what is left. */
export const dynamic = "force-dynamic";
/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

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

  const t = await prismaRefundStore().ledgerTotals(row.id);
  const left = maxRefundable(t.purchaseMinor, t.refundedMinor, t.pendingMinor);
  const asked = body.amount ? parseMinor(String(body.amount), row.currency) : left;
  if (asked === null || asked <= 0 || asked > left) return NextResponse.json({ error: "That amount is not available to refund.", maxMinor: left }, { status: 400 });

  const created = await D.paypalRefund.create({ data: { ledgerId: row.id, userId: user.id, captureId: cap.captureId, amountMinor: asked, currency: row.currency, status: "requested", idempotencyKey: randomUUID(), reason: String(body.reason ?? "").slice(0, 300) || null } });
  return NextResponse.json({ ok: true, id: created.id, status: "requested" });
}
