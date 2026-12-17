import { db } from "@/lib/db";
import { cleanPolicy, refundQuote, type RefundPolicy, type RefundQuote } from "./refund-policy";
import { prismaRefundStore } from "./paypal/prisma-store";

/* The refund policy applied to one real purchase: its price, its credits, what of them is still unused in the purse,
   what was already refunded or asked, and when it was paid. Used by the person's request and shown to them before asking. */

/* eslint-disable @typescript-eslint/no-explicit-any */
const D = db as unknown as Record<string, any>;

export async function refundPolicy(): Promise<RefundPolicy> {
  try {
    const row = await db.platformConfig.findUnique({ where: { key: "refund_policy" } });
    return cleanPolicy(row?.value);
  } catch {
    return cleanPolicy(null);
  }
}

export async function quoteForLedger(row: { id: string; userId: string | null; amountCents: number; coinsCredited: number; createdAt: Date }): Promise<RefundQuote> {
  const [policy, totals, wallet, cap] = await Promise.all([
    refundPolicy(),
    prismaRefundStore().ledgerTotals(row.id),
    row.userId ? D.userWallet.findUnique({ where: { userId: row.userId } }) : null,
    D.paypalCapture.findUnique({ where: { ledgerId: row.id } }).catch(() => null),
  ]);
  /* what is left of this purchase can never be more than the paid credits still in the purse */
  const unused = Math.min(Number(row.coinsCredited ?? 0), Math.max(0, Number(wallet?.paidCreditsRemaining ?? 0)));
  return refundQuote({
    priceMinor: totals.purchaseMinor || row.amountCents,
    grantedCredits: Number(row.coinsCredited ?? 0),
    unusedCredits: unused,
    refundedMinor: totals.refundedMinor,
    pendingMinor: totals.pendingMinor,
    paidAt: cap?.createdAt ?? row.createdAt,
    policy,
  });
}
