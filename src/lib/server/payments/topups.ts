import { publicOffers } from "@/lib/server/payments/paypal/plans";
import { paypalPlansPresent, prismaPlanStore } from "@/lib/server/payments/paypal/prisma-store";
import { formatMinor } from "@/lib/server/payments/paypal/money";

/* ------------------------------------------------------------------ */
/*  CREDIT TOP-UPS (founder, 2026-12-14) — one-time credits added to   */
/*  the purse WITHOUT changing the membership: the member keeps their  */
/*  plan and gets more usage. Sold as one-time PayPal orders through   */
/*  the existing checkout → capture path (kind "coins").               */
/*                                                                     */
/*  Prices: TOPUP_PRICES_MINOR (comma list, cents) — default 499, 999, */
/*  2499 EUR. Credits follow the Explorer plan's own rate (its live,   */
/*  approved version when there is one): a top-up never gives more    */
/*  per euro than a membership does, so plans stay the better value.   */
/* ------------------------------------------------------------------ */

export interface TopUp {
  sku: string;
  priceMinor: number;
  currency: string;
  /** "4.99" */
  price: string;
  credits: number;
}

const DEFAULT_PRICES = [499, 999, 2499];

function prices(): number[] {
  const raw = (process.env.TOPUP_PRICES_MINOR ?? "").split(",").map((s) => Number.parseInt(s.trim(), 10));
  const ok = raw.filter((n) => Number.isInteger(n) && n >= 100 && n <= 100_000);
  return ok.length ? ok.slice(0, 4) : DEFAULT_PRICES;
}

/** the rate a top-up follows: the Explorer plan's credits per cent (live version first, else the proposal) */
async function explorerRate(): Promise<{ perMinor: number; currency: string }> {
  const tables = await paypalPlansPresent().catch(() => false);
  const offers = await publicOffers(tables ? prismaPlanStore() : null, { provisionOnDemand: true });
  const explorer = offers.find((o) => o.key === "explorer") ?? offers[0];
  const priceMinor = Math.round(Number.parseFloat(explorer.price) * 100);
  return { perMinor: explorer.creditsPerPeriod / Math.max(1, priceMinor), currency: explorer.currency };
}

export async function topUpOffers(): Promise<TopUp[]> {
  const rate = await explorerRate();
  return prices().map((priceMinor) => ({
    sku: `topup_${priceMinor}`,
    priceMinor,
    currency: rate.currency,
    price: formatMinor(priceMinor, rate.currency),
    credits: Math.floor(priceMinor * rate.perMinor),
  }));
}

/** the server's own truth for a top-up sku (the browser's price is never trusted) */
export async function resolveTopUp(sku: string): Promise<TopUp | null> {
  if (!/^topup_\d{3,6}$/.test(sku)) return null;
  return (await topUpOffers()).find((t) => t.sku === sku) ?? null;
}
