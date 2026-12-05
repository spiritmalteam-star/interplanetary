/* MEMBERSHIP PLANS — versioned snapshots. A subscription is bound to the snapshot it was agreed under (price, currency, credits per period); a later
   price change is a NEW version and never edits an agreed one. Prices below are PROPOSALS awaiting the founder's approval: nothing is provisioned or
   sold from them until the founder approves and provisions plans (founder-only, idempotent). */

export interface PlanVersion { key: string; version: number; label: string; priceMinor: number; currency: string; creditsPerPeriod: number; interval: "MONTH" | "YEAR"; approved: boolean }

export const PROPOSED_PLANS: PlanVersion[] = [
  { key: "explorer", version: 1, label: "Explorer", priceMinor: 999, currency: "EUR", creditsPerPeriod: 800, interval: "MONTH", approved: false },
  { key: "expansion", version: 1, label: "Expansion", priceMinor: 1999, currency: "EUR", creditsPerPeriod: 1700, interval: "MONTH", approved: false },
  { key: "infinite-explorer", version: 1, label: "Infinite Explorer", priceMinor: 4999, currency: "EUR", creditsPerPeriod: 4500, interval: "MONTH", approved: false },
];
export const PROPOSED_CREDIT_PACKS_EUR = [5, 10, 20, 50, 100, 200];

/** only an approved version can be sold; the latest approved version of a key wins for NEW subscribers */
export function sellablePlan(plans: PlanVersion[], key: string): PlanVersion | null {
  const ok = plans.filter((p) => p.key === key && p.approved).sort((a, b) => b.version - a.version);
  return ok[0] ?? null;
}

/** the terms shown (and recorded) before consent: nothing is implied */
export function consentTerms(p: PlanVersion) {
  return { amountMinor: p.priceMinor, currency: p.currency, interval: p.interval, creditsPerPeriod: p.creditsPerPeriod, renews: true, cancelAnytime: true };
}
