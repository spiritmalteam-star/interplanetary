import { NextRequest, NextResponse } from "next/server";
import { paypalConfigLive } from "@/lib/server/payments/paypal/connect";
import { PaypalClient } from "@/lib/server/payments/paypal/client";
import { handleEvent } from "@/lib/server/payments/paypal/engine";
import { paypalTablesPresent, prismaPaypalStore } from "@/lib/server/payments/paypal/prisma-store";

/* POST /api/webhooks/paypal — the only door PayPal's truth enters.
   Signature (PayPal's own verification) FIRST; then one durable, deduplicated write; the acknowledgement
   follows the write, so a fall answers 5xx and PayPal's honest replay returns. This door is deliberately
   NOT closed by the purchase switch: cancellations, refunds, reversals and reconciliation must keep arriving. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function POST(req: NextRequest) {
  const cfg = await paypalConfigLive();
  if (!cfg.ready) return NextResponse.json({ error: "PayPal is not configured." }, { status: 503, headers: H });
  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ error: "Too large." }, { status: 413, headers: H });
  const names = ["paypal-auth-algo", "paypal-cert-url", "paypal-transmission-id", "paypal-transmission-sig", "paypal-transmission-time"];
  const headers: Record<string, string | null> = {};
  for (const n of names) headers[n] = req.headers.get(n);
  if (names.some((n) => !headers[n])) return NextResponse.json({ error: "No signature." }, { status: 400, headers: H });

  let trusted = false;
  try { trusted = await new PaypalClient(cfg).verifyWebhook(headers, raw); } catch { return NextResponse.json({ error: "Verification unavailable." }, { status: 503, headers: H }); }
  if (!trusted) return NextResponse.json({ error: "Invalid signature." }, { status: 400, headers: H });

  if (!(await paypalTablesPresent())) return NextResponse.json({ error: "Ledger tables not installed." }, { status: 503, headers: H });
  let ev: { id?: string; event_type?: string };
  try { ev = JSON.parse(raw); } catch { return NextResponse.json({ error: "Bad body." }, { status: 400, headers: H }); }
  if (!ev.id || !ev.event_type) return NextResponse.json({ error: "Bad event." }, { status: 400, headers: H });

  const out = await handleEvent(prismaPaypalStore(), ev as Parameters<typeof handleEvent>[1]);
  if (out === "failed") return NextResponse.json({ error: "Handling failed; retry invited." }, { status: 500, headers: H });
  return NextResponse.json({ received: true }, { headers: H });
}
