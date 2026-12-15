import { NextRequest, NextResponse } from "next/server";
import { paypalConfigLive } from "@/lib/server/payments/paypal/connect";
import { isAdminRequest } from "@/lib/server/admin";
import { db } from "@/lib/db";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { approveRefund, rejectRefund } from "@/lib/server/payments/paypal/refunds";
import { paypalTablesPresent, prismaRefundStore } from "@/lib/server/payments/paypal/prisma-store";

/* Founder only. GET lists refund requests + recent events; POST { id, decision: "approve" | "reject", note? } decides one.
   Approval is the ONLY thing that calls PayPal's refund, once, with the stored idempotency key. Never closed by the purchase switch. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  if (!(await paypalTablesPresent())) return NextResponse.json({ tables: false, refunds: [], events: [] }, { headers: H });
  const [refunds, events] = await Promise.all([
    D.paypalRefund.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    D.paypalEvent.findMany({ orderBy: { createdAt: "desc" }, take: 20, select: { eventId: true, eventType: true, status: true, note: true, createdAt: true } }),
  ]);
  return NextResponse.json({ tables: true, refunds, events }, { headers: H });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const body = (await req.json().catch(() => null)) as { id?: string; decision?: string; note?: string } | null;
  if (!body?.id || (body.decision !== "approve" && body.decision !== "reject")) return NextResponse.json({ error: "Say which refund and approve or reject." }, { status: 400, headers: H });
  const store = prismaRefundStore();
  if (body.decision === "reject") return NextResponse.json(await rejectRefund(store, body.id, "founder", body.note ?? ""), { headers: H });
  const cfg = await paypalConfigLive();
  if (!cfg.ready) return NextResponse.json({ ok: false, reason: "not_configured" }, { status: 503, headers: H });
  return NextResponse.json(await approveRefund(store, new PaypalClient(cfg), body.id, "founder"), { headers: H });
}
