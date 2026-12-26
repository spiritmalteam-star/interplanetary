import { NextResponse } from "next/server";
import { paymentsPaused } from "@/lib/server/exchange-config";
import { paypalConfigLive } from "@/lib/server/payments/paypal/connect";
import { membershipsOpen, purchasesOpen } from "@/lib/server/payments/paypal/config";
import { paypalPlansPresent, prismaPlanStore } from "@/lib/server/payments/paypal/prisma-store";
import { publicOffers } from "@/lib/server/payments/paypal/plans";

/* GET — what the Purse may show about PayPal memberships: whether each door is open, and the plans with their consent terms.
   Public and secret-free. A plan that is not approved and provisioned is listed as a proposal and can never be bought. */
export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await paypalConfigLive();
  const taking = !(await paymentsPaused());
  const tables = await paypalPlansPresent();
  return NextResponse.json(
    {
      mode: cfg.mode,
      membershipsOpen: taking && membershipsOpen(cfg) && tables,
      purchasesOpen: taking && purchasesOpen(cfg) && tables,
      plans: await publicOffers(tables ? prismaPlanStore() : null, { provisionOnDemand: true }),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
