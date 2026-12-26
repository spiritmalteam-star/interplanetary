import { NextResponse } from "next/server";
import { paypalAllowance, paymentsMode } from "@/lib/server/payments/mode";
import { paymentsPaused } from "@/lib/server/exchange-config";
import { topUpOffers } from "@/lib/server/payments/topups";

/* GET — the credit top-ups the purse may show (public, secret-free): whether one-time PayPal purchases are open, and each
   top-up's price and credits as the server computes them. */
export const dynamic = "force-dynamic";

export async function GET() {
  const open = paypalAllowance().ok && !(await paymentsPaused());
  return NextResponse.json(
    { open, mode: paymentsMode(), packs: await topUpOffers().catch(() => []) },
    { headers: { "cache-control": "no-store" } }
  );
}
