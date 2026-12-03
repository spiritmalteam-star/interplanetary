/* ------------------------------------------------------------------ */
/*  THE ECONOMICS CORE — the founder's pricing law, as pure arithmetic. */
/*                                                                     */
/*  The law: price = 2× the ACTUAL provider cost, by default. It rides  */
/*  the existing pricing engine (priceFor / PricingRule) — this file    */
/*  adds only what that engine did not have:                            */
/*    • credits in MICRO-CREDITS (1 credit = 1,000,000), so a cheap      */
/*      operation is charged what it really is, never rounded up to a   */
/*      whole credit                                                    */
/*    • reserve-then-reconcile: an upper-bound estimate is held before  */
/*      the provider is asked; the actual usage settles it afterwards   */
/*    • spending limits and the global protection check                 */
/*    • two independent mechanisms: UNIVERSAL (the 2× computational     */
/*      price) and SOVEREIGN (a subscription for portal access with the */
/*      visitor's own provider credentials and NO markup on their use)  */
/*  Nothing here touches a database, a provider or a purse. Commercial  */
/*  enforcement lives elsewhere and stays OFF until the founder        */
/*  verifies payments and accounting.                                   */
/* ------------------------------------------------------------------ */

import { priceFor, DEFAULT_RULE, type PricingRule } from "./server/pricing-engine.ts";
import type { PriceRow } from "./server/usage-parse.ts";

export const MICRO_CREDIT = 1_000_000;

export type Mechanism = "universal" | "sovereign";

export interface SovereignPlan {
  id: "sovereign_monthly" | "sovereign_annual";
  priceCents: number;
  currency: "eur";
  interval: "month" | "year";
}
export const SOVEREIGN_PLANS: SovereignPlan[] = [
  { id: "sovereign_monthly", priceCents: 799, currency: "eur", interval: "month" },
  { id: "sovereign_annual", priceCents: 7900, currency: "eur", interval: "year" },
];

export interface EconomicConfig {
  /** the pricing rule — default: multiplier 2 (the founder's law) */
  rule: PricingRule;
  /** micro-USD one whole credit is worth (default $0.10, from the 100-credit pack) */
  creditValueMicroUsd: number;
  /** fixed infrastructure charge per operation, micro-USD, added to the provider cost BEFORE the multiplier */
  infrastructureMicroUsd: number;
  /** per-operation overrides of the infrastructure charge */
  infrastructureByOperation: Record<string, number>;
  /** the smallest charge for any operation with real cost, in micro-credits */
  minChargeMicroCredits: number;
  /** the hold is estimate × this, so a long answer cannot overrun it */
  reserveSafety: number;
  /** the most one operation may ever charge, in micro-credits (global protection; 0 = none) */
  perOperationCapMicroCredits: number;
  /** per visitor, per UTC day, micro-credits (0 = none) */
  perUserDailyCapMicroCredits: number;
  /** all visitors, per UTC day, micro-USD of PROVIDER cost (0 = none) */
  globalDailyProviderCostCapMicroUsd: number;
  /** a visitor whose daily cap would be exceeded by the ESTIMATE is refused before the provider is asked */
  refuseOnEstimateOverCap: boolean;
}

export const DEFAULT_ECONOMICS: EconomicConfig = {
  rule: DEFAULT_RULE,
  creditValueMicroUsd: 100_000,
  infrastructureMicroUsd: 0,
  infrastructureByOperation: {},
  minChargeMicroCredits: 100, // 0.0001 credit
  reserveSafety: 1.25,
  perOperationCapMicroCredits: 0,
  perUserDailyCapMicroCredits: 0,
  globalDailyProviderCostCapMicroUsd: 0,
  refuseOnEstimateOverCap: true,
};

const num = (v: unknown, d: number, min = 0, max = 1e15): number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : d;

/** The founder's stored config, re-shaped: anything malformed falls to the default. */
export function parseEconomics(raw: unknown): EconomicConfig {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const r = o.rule && typeof o.rule === "object" ? (o.rule as Record<string, unknown>) : null;
  const modes = ["multiplier", "target_margin", "fixed_price", "min_profit"] as const;
  const mode = r && modes.find((m) => m === r.mode);
  const rule: PricingRule = mode
    ? {
        mode,
        multiplier: num(r!.multiplier, 2, 0, 100),
        targetMargin: num(r!.targetMargin, 0.5, 0, 0.95),
        fixedPriceMicro: num(r!.fixedPriceMicro, 0),
        minProfitMicro: num(r!.minProfitMicro, 0),
      }
    : DEFAULT_RULE;
  const by: Record<string, number> = {};
  if (o.infrastructureByOperation && typeof o.infrastructureByOperation === "object")
    for (const [k, v] of Object.entries(o.infrastructureByOperation as Record<string, unknown>))
      if (/^[a-z][a-z0-9_]{0,40}$/.test(k)) by[k] = num(v, 0);
  return {
    rule,
    creditValueMicroUsd: Math.max(1, num(o.creditValueMicroUsd, DEFAULT_ECONOMICS.creditValueMicroUsd, 1)),
    infrastructureMicroUsd: num(o.infrastructureMicroUsd, 0),
    infrastructureByOperation: by,
    minChargeMicroCredits: Math.round(num(o.minChargeMicroCredits, DEFAULT_ECONOMICS.minChargeMicroCredits)),
    reserveSafety: num(o.reserveSafety, DEFAULT_ECONOMICS.reserveSafety, 1, 10),
    perOperationCapMicroCredits: Math.round(num(o.perOperationCapMicroCredits, 0)),
    perUserDailyCapMicroCredits: Math.round(num(o.perUserDailyCapMicroCredits, 0)),
    globalDailyProviderCostCapMicroUsd: Math.round(num(o.globalDailyProviderCostCapMicroUsd, 0)),
    refuseOnEstimateOverCap: o.refuseOnEstimateOverCap !== false,
  };
}

export interface OperationQuote {
  mechanism: Mechanism;
  providerCostMicroUsd: number;
  infrastructureMicroUsd: number;
  priceMicroUsd: number;
  microCredits: number;
  /** true when the visitor's own credentials paid the provider (sovereign) */
  byok: boolean;
  capped: boolean;
}

/** What one operation costs the visitor. UNIVERSAL: (provider cost +
    infrastructure) priced by the founder's rule. SOVEREIGN: the visitor
    pays their own provider directly — no markup, no per-use charge here
    (their subscription is the portal's price). */
export function quoteOperation(
  providerCostMicroUsd: number,
  operation: string,
  mechanism: Mechanism = "universal",
  cfg: EconomicConfig = DEFAULT_ECONOMICS
): OperationQuote {
  const cost = Math.max(0, Math.round(providerCostMicroUsd || 0));
  if (mechanism === "sovereign")
    return { mechanism, providerCostMicroUsd: cost, infrastructureMicroUsd: 0, priceMicroUsd: 0, microCredits: 0, byok: true, capped: false };
  const infra = cost > 0 ? cfg.infrastructureByOperation[operation] ?? cfg.infrastructureMicroUsd : 0;
  const price = priceFor(cost + infra, cfg.rule);
  let micro = Math.round((price * MICRO_CREDIT) / cfg.creditValueMicroUsd);
  if (cost > 0 && micro < cfg.minChargeMicroCredits) micro = cfg.minChargeMicroCredits;
  let capped = false;
  if (cfg.perOperationCapMicroCredits > 0 && micro > cfg.perOperationCapMicroCredits) {
    micro = cfg.perOperationCapMicroCredits;
    capped = true;
  }
  return { mechanism, providerCostMicroUsd: cost, infrastructureMicroUsd: infra, priceMicroUsd: price, microCredits: micro, byok: false, capped };
}

/* ---- reserve before, reconcile after ---- */

/** A deliberately generous token estimate from characters (never an under-count for prose). */
export const estimateTokens = (chars: number) => Math.ceil(Math.max(0, chars) / 3.2);

/** Upper-bound provider cost BEFORE the call: the whole prompt plus the whole output allowance. */
export function estimateCostMicroUsd(
  input: { inputChars: number; maxOutputTokens: number },
  price: PriceRow
): number {
  const inT = estimateTokens(input.inputChars);
  const outT = Math.max(0, Math.round(input.maxOutputTokens));
  return Math.round((inT * price.inputPerMtokMicro + outT * price.outputPerMtokMicro) / 1_000_000);
}

export interface Reservation {
  holdMicroCredits: number;
  estimate: OperationQuote;
}
export function planReservation(
  estimatedCostMicroUsd: number,
  operation: string,
  mechanism: Mechanism,
  cfg: EconomicConfig = DEFAULT_ECONOMICS
): Reservation {
  const q = quoteOperation(estimatedCostMicroUsd, operation, mechanism, cfg);
  return { holdMicroCredits: Math.ceil(q.microCredits * cfg.reserveSafety), estimate: q };
}

export interface Settlement {
  consumedMicroCredits: number;
  returnedMicroCredits: number;
  /** actual price beyond the hold — absorbed by the platform, never billed after the fact */
  absorbedMicroCredits: number;
  actual: OperationQuote;
}
/** The provider's REPORTED usage settles the hold: the visitor pays the
    actual price, never more than they held; what was not used returns. */
export function settle(
  holdMicroCredits: number,
  actualCostMicroUsd: number | null,
  operation: string,
  mechanism: Mechanism,
  cfg: EconomicConfig = DEFAULT_ECONOMICS
): Settlement {
  /* usage not reported (null): the honest fallback is NOT to guess a
     price up — the hold is released in full and the gap is logged */
  const actual = quoteOperation(actualCostMicroUsd ?? 0, operation, mechanism, cfg);
  const consumed = actualCostMicroUsd === null ? 0 : Math.min(holdMicroCredits, actual.microCredits);
  return {
    consumedMicroCredits: consumed,
    returnedMicroCredits: holdMicroCredits - consumed,
    absorbedMicroCredits: Math.max(0, actual.microCredits - holdMicroCredits),
    actual,
  };
}

/* ---- the global protection check ---- */

export interface SpendState {
  userTodayMicroCredits: number;
  globalTodayProviderCostMicroUsd: number;
}
export type LimitVerdict = { ok: true } | { ok: false; reason: "user_daily_cap" | "global_cost_cap"; message: string };
export function checkLimits(
  state: SpendState,
  hold: Reservation,
  cfg: EconomicConfig = DEFAULT_ECONOMICS
): LimitVerdict {
  if (!cfg.refuseOnEstimateOverCap) return { ok: true };
  if (cfg.perUserDailyCapMicroCredits > 0 && state.userTodayMicroCredits + hold.holdMicroCredits > cfg.perUserDailyCapMicroCredits)
    return { ok: false, reason: "user_daily_cap", message: "Today's allowance for this passage is spent — it renews at midnight UTC." };
  if (
    cfg.globalDailyProviderCostCapMicroUsd > 0 &&
    state.globalTodayProviderCostMicroUsd + hold.estimate.providerCostMicroUsd > cfg.globalDailyProviderCostCapMicroUsd
  )
    return { ok: false, reason: "global_cost_cap", message: "The Mirror is resting for today to protect the whole community's shared light." };
  return { ok: true };
}

export const formatCredits = (microCredits: number) => (microCredits / MICRO_CREDIT).toFixed(microCredits >= 10_000 ? 4 : 6);
