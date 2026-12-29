import { SPEND_KINDS, type SpendKind } from "./prices.ts";
import type { Limits } from "./ledger.ts";

/* THE FOUNDER'S SPENDING RULES (PlatformConfig "spend_policy") — pure.
   off      nothing is written, nothing is refused (as before)
   watch    every paid call is written down, nothing is refused
   enforce  a call that would pass a limit is refused before the provider is asked */
export const SPEND_MODES = ["off", "watch", "enforce"] as const;
export type SpendMode = (typeof SPEND_MODES)[number];
export interface SpendPolicy { mode: SpendMode; /** US dollars a day; null = only the total counts */ kinds: Record<SpendKind, number | null>; external: number | null }

const usd = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, 1_000_000) : null);

export function cleanPolicy(raw: unknown): SpendPolicy {
  const r = (raw && typeof raw === "object" ? raw : {}) as { mode?: unknown; kinds?: Record<string, unknown>; external?: unknown };
  const k = r.kinds && typeof r.kinds === "object" ? r.kinds : {};
  return {
    mode: SPEND_MODES.includes(r.mode as SpendMode) ? (r.mode as SpendMode) : "off",
    kinds: Object.fromEntries(SPEND_KINDS.map((x) => [x, usd(k[x])])) as Record<SpendKind, number | null>,
    external: usd(r.external),
  };
}

export const limitsOf = (p: SpendPolicy, dailyUsd: number): Limits => ({
  totalMicro: Math.round(dailyUsd * 1e6),
  kinds: Object.fromEntries(SPEND_KINDS.map((k) => [k, p.kinds[k] === null ? null : Math.round(p.kinds[k]! * 1e6)])),
  externalMicro: p.external === null ? null : Math.round(p.external * 1e6),
});

/** the marker every refusal carries: the fallbacks read "402", and the house's signals leave it alone (the provider is not out of money) */
export const BUDGET_MARK = "house budget reached";
export type RefusalReason = "total" | SpendKind | "external" | "no_price" | "ledger";
export class SpendRefusedError extends Error {
  code = "spend_refused";
  readonly reason: RefusalReason;
  constructor(reason: RefusalReason, who = "maker") {
    super(`${who} 402: ${BUDGET_MARK} (${reason})`);
    this.name = "SpendRefusedError";
    this.reason = reason;
  }
}
export const isSpendRefusal = (e: unknown): boolean => (e instanceof Error ? e.message : String(e ?? "")).includes(BUDGET_MARK);

/** what an error says about money: a provider that answered with a refusal sold nothing; silence or a cut line may still be billed */
export function nothingWasBought(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400) return status !== 408 && status !== 499 && status !== 504;
  const m = err instanceof Error ? err.message : String(err ?? "");
  if (/abort|timed? ?out|\b408\b|\b499\b|\b504\b/i.test(m)) return false;
  return /\b[45]\d\d\b|ECONNREFUSED|ENOTFOUND|API_KEY_INVALID|did not answer/i.test(m);
}
