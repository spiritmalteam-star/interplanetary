/* ------------------------------------------------------------------ */
/*  AKASHIC — FREE KNOWLEDGE, FAIR USE.                                */
/*  No credits are ever deducted for Akashic. Free is not unlimited:   */
/*  the founder sets a per-visitor daily allowance and daily/monthly   */
/*  provider budgets (stored in PlatformConfig key `akashic_policy`).  */
/*  When a limit is reached the visitor gets the honest reason — never */
/*  a silent downgrade into a paid interaction. Pure, no I/O.          */
/* ------------------------------------------------------------------ */

export interface AkashicPolicy {
  /** requests one visitor may make per rolling 24h */
  perUserDaily: number;
  /** all visitors together, per UTC day / month — a cap that needs no price at all */
  dailyRequestsCap: number;
  monthlyRequestsCap: number;
  /** provider spend ceilings (micro-USD) per UTC day / month; null = none set */
  dailyBudgetMicro: number | null;
  monthlyBudgetMicro: number | null;
  /** what one request is ASSUMED to cost when no real price/usage was recorded
      (micro-USD). Unknown cost never counts as free. */
  assumedCostPerRequestMicro: number;
}

/* Safe defaults: public operation is never unbounded. The founder may
   change every number (PlatformConfig key `akashic_policy`). */
export const DEFAULT_AKASHIC_POLICY: AkashicPolicy = {
  perUserDaily: 60,
  dailyRequestsCap: 2_000,
  monthlyRequestsCap: 40_000,
  dailyBudgetMicro: 3_000_000, // $3 / day
  monthlyBudgetMicro: 60_000_000, // $60 / month
  assumedCostPerRequestMicro: 3_000, // $0.003 — a conservative flash-lite estimate
};

export interface AkashicUsageNow {
  userRequests24h: number;
  requestsToday: number;
  requestsMonth: number;
  /** recorded (priced) cost, micro-USD — null/0 when none is priced */
  pricedSpendTodayMicro: number | null;
  pricedSpendMonthMicro: number | null;
  /** requests with NO recorded cost — counted at the assumed price, never as free */
  unpricedRequestsToday: number;
  unpricedRequestsMonth: number;
}

export type AkashicVerdict =
  | { ok: true }
  | { ok: false; reason: "user_daily" | "daily_requests" | "monthly_requests" | "daily_budget" | "monthly_budget" | "unavailable"; message: string };

const nonNeg = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
/** a budget may be null (explicitly none) only when the founder writes null */
const budgetOr = (o: Record<string, unknown>, k: string, fallback: number | null): number | null => {
  if (!(k in o)) return fallback;
  const v = o[k];
  if (v === null) return null;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
};

export function parseAkashicPolicy(raw: unknown): AkashicPolicy {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_AKASHIC_POLICY;
  return {
    perUserDaily: nonNeg(o.perUserDaily, d.perUserDaily),
    dailyRequestsCap: nonNeg(o.dailyRequestsCap, d.dailyRequestsCap),
    monthlyRequestsCap: nonNeg(o.monthlyRequestsCap, d.monthlyRequestsCap),
    dailyBudgetMicro: budgetOr(o, "dailyBudgetMicro", d.dailyBudgetMicro),
    monthlyBudgetMicro: budgetOr(o, "monthlyBudgetMicro", d.monthlyBudgetMicro),
    assumedCostPerRequestMicro: nonNeg(o.assumedCostPerRequestMicro, d.assumedCostPerRequestMicro),
  };
}

const block = (reason: Exclude<AkashicVerdict, { ok: true }>["reason"], message: string): AkashicVerdict => ({ ok: false, reason, message });

/** Effective spend = recorded cost + (requests without a recorded cost × the assumed price). */
export function effectiveSpendMicro(priced: number | null, unpriced: number, assumed: number): number {
  return (priced ?? 0) + unpriced * assumed;
}

export function evaluateAkashic(p: AkashicPolicy, u: AkashicUsageNow): AkashicVerdict {
  if (u.userRequests24h >= p.perUserDaily)
    return block("user_daily", "Akashic is free, and its shelves keep a fair share for everyone. You have reached today's allowance — it opens again within a day.");
  if (u.requestsToday >= p.dailyRequestsCap)
    return block("daily_requests", "Akashic is free, and today's shared allowance for everyone has been used. It opens again tomorrow.");
  if (u.requestsMonth >= p.monthlyRequestsCap)
    return block("monthly_requests", "Akashic is free, and this month's shared allowance has been used. It opens again next month.");
  if (p.dailyBudgetMicro !== null &&
      effectiveSpendMicro(u.pricedSpendTodayMicro, u.unpricedRequestsToday, p.assumedCostPerRequestMicro) >= p.dailyBudgetMicro)
    return block("daily_budget", "Akashic is free, and today's shared allowance for everyone has been used. It opens again tomorrow.");
  if (p.monthlyBudgetMicro !== null &&
      effectiveSpendMicro(u.pricedSpendMonthMicro, u.unpricedRequestsMonth, p.assumedCostPerRequestMicro) >= p.monthlyBudgetMicro)
    return block("monthly_budget", "Akashic is free, and this month's shared allowance has been used. It opens again next month.");
  return { ok: true };
}

export const AKASHIC_OPERATIONS = new Set(["akashic", "akashic_chat"]);

/** A reservation row: written (unpriced → counted at the assumed price)
    inside the same serialized step that judges the caps, released when
    the real usage is recorded. Concurrent requests therefore cannot all
    pass one stale count. */
export const AKASHIC_HOLD_OPERATION = "akashic_hold";

/** Shown when safety cannot be established (the ledger cannot be read). */
export const AKASHIC_UNAVAILABLE_MESSAGE =
  "Akashic is free, and it is resting for a short while so its shared allowance can be kept safe. Please try again in a few minutes.";
