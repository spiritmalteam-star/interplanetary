import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { applyApproved, decide, getRecoveryPolicy, proposeRefundRecoveries, setRecoveryPolicy, syncFees, type StripeReader } from "@/lib/server/reconciliation";

/* GET/POST /api/admin/founder/reconciliation — founder-only (404 to everyone else).
   Read-only Stripe sync (fees, disputes), the refund-recovery review queue,
   and the recovery policy (default "off"). Nothing here initiates a payment,
   refund or transfer; Stripe is only ever READ. Prefer a restricted read-only
   key in STRIPE_READONLY_KEY; STRIPE_SECRET_KEY is the fallback. */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const url = new URL(req.url);
  const take = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
  const cursor = url.searchParams.get("cursor");
  const status = url.searchParams.get("status");
  const [policy, byStatus, fees, feeTotals, queue] = await Promise.all([
    getRecoveryPolicy(db),
    db.refundReconciliation.groupBy({ by: ["status"], _count: { _all: true }, _sum: { recoverableCredits: true, exceptionCredits: true } }),
    db.paymentFee.groupBy({ by: ["kind", "status"], _count: { _all: true } }),
    db.paymentFee.groupBy({ by: ["kind", "settlementCurrency"], where: { status: "verified" }, _sum: { grossCents: true, feeCents: true, netCents: true } }),
    db.refundReconciliation.findMany({ where: status ? { status } : undefined, orderBy: { createdAt: "desc" }, take: take + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) }),
  ]);
  const page = queue.slice(0, take);
  return NextResponse.json(
    {
      source: "RefundReconciliation, PaymentFee (read from Stripe), PlatformConfig",
      policy: { mode: policy, note: "off = proposals are recorded but never applied; review = the founder may approve and apply each one" },
      refunds: byStatus.map((r) => ({ status: r.status, count: r._count._all, recoverableCredits: r._sum.recoverableCredits ?? 0, exceptionCredits: r._sum.exceptionCredits ?? 0 })),
      fees: { byStatus: fees.map((r) => ({ kind: r.kind, status: r.status, count: r._count._all })), verifiedTotalsCents: feeTotals },
      queue: page,
      nextCursor: queue.length > take ? page[page.length - 1].id : null,
    },
    { headers: NO_STORE }
  );
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const user = await getSessionUser(req);
  const by = user?.email ?? "founder";
  const body = (await req.json().catch(() => null)) as { action?: string; id?: string; mode?: string } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  switch (body?.action) {
    case "sync": {
      const key = process.env.STRIPE_READONLY_KEY || process.env.STRIPE_SECRET_KEY;
      if (!key) return NextResponse.json({ error: "No Stripe key configured (STRIPE_READONLY_KEY recommended).", status: "not_connected" }, { status: 503, headers: NO_STORE });
      const stripe = new Stripe(key, { typescript: true }) as unknown as StripeReader;
      const fees = await syncFees(db, stripe);
      const refunds = await proposeRefundRecoveries(db, stripe);
      return NextResponse.json({ ok: true, fees, refunds }, { headers: NO_STORE });
    }
    case "approve":
    case "dismiss":
      if (!id) break;
      return NextResponse.json({ ok: await decide(db, id, body.action, by) }, { headers: NO_STORE });
    case "apply": {
      if (!id) break;
      const r = await applyApproved(db, id, by);
      return NextResponse.json(r, { status: r.ok ? 200 : r.reason === "error" ? 500 : 409, headers: NO_STORE });
    }
    case "set_policy":
      if (body.mode !== "off" && body.mode !== "review") break;
      await setRecoveryPolicy(db, body.mode, by);
      return NextResponse.json({ ok: true, mode: body.mode }, { headers: NO_STORE });
  }
  return NextResponse.json({ error: "Unknown action or missing id." }, { status: 400, headers: NO_STORE });
}
