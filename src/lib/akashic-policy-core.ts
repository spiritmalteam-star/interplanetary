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
  /** provider spend ceiling per UTC day, micro-USD; null = no ceiling set */
  dailyBudgetMicro: number | null;
  /** provider spend ceiling per UTC month, micro-USD; null = no ceiling set */
  monthlyBudgetMicro: number | null;
}

export const DEFAULT_AKASHIC_POLICY: AkashicPolicy = {
  perUserDaily: 60,
  dailyBudgetMicro: null,
  monthlyBudgetMicro: null,
};

export interface AkashicUsageNow {
  userRequests24h: number;
  /** summed estimated provider cost; null = nothing priced yet (unknown, not zero) */
  spendTodayMicro: number | null;
  spendMonthMicro: number | null;
}

export type AkashicVerdict =
  | { ok: true }
  | { ok: false; reason: "user_daily" | "daily_budget" | "monthly_budget"; message: string };

const posInt = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
const budget = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;

export function parseAkashicPolicy(raw: unknown): AkashicPolicy {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    perUserDaily: posInt(o.perUserDaily, DEFAULT_AKASHIC_POLICY.perUserDaily),
    dailyBudgetMicro: budget(o.dailyBudgetMicro),
    monthlyBudgetMicro: budget(o.monthlyBudgetMicro),
  };
}

export function evaluateAkashic(p: AkashicPolicy, u: AkashicUsageNow): AkashicVerdict {
  if (u.userRequests24h >= p.perUserDaily) {
    return {
      ok: false,
      reason: "user_daily",
      message:
        "Akashic is free, and its shelves keep a fair share for everyone. You have reached today's allowance — it opens again within a day.",
    };
  }
  if (p.dailyBudgetMicro !== null && u.spendTodayMicro !== null && u.spendTodayMicro >= p.dailyBudgetMicro) {
    return {
      ok: false,
      reason: "daily_budget",
      message:
        "Akashic is free, and today's shared allowance for everyone has been used. It opens again tomorrow.",
    };
  }
  if (p.monthlyBudgetMicro !== null && u.spendMonthMicro !== null && u.spendMonthMicro >= p.monthlyBudgetMicro) {
    return {
      ok: false,
      reason: "monthly_budget",
      message:
        "Akashic is free, and this month's shared allowance has been used. It opens again next month.",
    };
  }
  return { ok: true };
}

export const AKASHIC_OPERATIONS = new Set(["akashic", "akashic_chat"]);
