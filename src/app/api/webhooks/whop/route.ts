import { NextRequest, NextResponse } from "next/server";
import { unwrapWebhook } from "@whop/sdk/helpers";
import { whopConfig } from "@/lib/server/payments/whop/config";
import { engineConfig, handleWhopEvent, type WhopEventIn } from "@/lib/server/payments/whop/engine";
import { whopApi } from "@/lib/server/payments/whop/client";
import { prismaWhopStore, whopTablesPresent } from "@/lib/server/payments/whop/prisma-store";

/* POST /api/webhooks/whop — the only door Whop's truth enters.
   The signature is checked FIRST, on the raw body, by Whop's own SDK helper (Standard Webhooks: webhook-id, webhook-timestamp,
   webhook-signature; a timestamp more than 5 minutes off is refused). Then one deduplicated write per webhook id; every fact is read
   back from Whop's API before anything moves. Deliberately NOT closed by the checkout switch: renewals, cancellations, refunds and
   disputes keep arriving. A failure answers 5xx so Whop retries. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const c = whopConfig();
  if (!c.webhookReady) return NextResponse.json({ error: "Whop is not configured." }, { status: 503, headers: H });
  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ error: "Too large." }, { status: 413, headers: H });
  const headers: Record<string, string> = {};
  for (const n of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
    const v = req.headers.get(n);
    if (!v) return NextResponse.json({ error: "No signature." }, { status: 400, headers: H });
    headers[n] = v;
  }
  let ev: WhopEventIn;
  try {
    ev = unwrapWebhook<WhopEventIn>(raw, { headers, key: c.webhookSecret });
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400, headers: H });
  }
  if (!ev || typeof ev.type !== "string") return NextResponse.json({ error: "Bad event." }, { status: 400, headers: H });
  /* the dedupe key is the delivery's own webhook-id (Whop's guide: store it and skip repeats) */
  ev = { ...ev, id: headers["webhook-id"] };
  if (!(await whopTablesPresent())) return NextResponse.json({ error: "Ledger tables not installed." }, { status: 503, headers: H });
  const out = await handleWhopEvent(prismaWhopStore(), whopApi(c), engineConfig(c), ev);
  if (out === "failed") return NextResponse.json({ error: "Handling failed; retry invited." }, { status: 500, headers: H });
  return NextResponse.json({ received: true }, { headers: H });
}
