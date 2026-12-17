/* ------------------------------------------------------------------ */
/*  THE REFUND POLICY (founder, 2026-12-17) — as the frontier AI apps   */
/*  do it: payments are non-refundable except where the law requires.  */
/*  What the law requires here (EU-style 14-day withdrawal for digital  */
/*  content) is honoured narrowly:                                      */
/*   · only within the window (default 14 days from the payment);       */
/*   · only for the credits of that payment still UNUSED — used credits */
/*     were delivered and are never paid back;                          */
/*   · minus the payment processor's fee, which PayPal keeps on every   */
/*     refund — so a refund never costs the house money;                */
/*   · nothing at all when what is left would not cover that fee.       */
/*  Pure arithmetic in minor units (cents); the founder decides each    */
/*  request in the console. Founder-tunable: PlatformConfig            */
/*  "refund_policy" { windowDays, feePercent, feeFixedMinor }.          */
/* ------------------------------------------------------------------ */

export interface RefundPolicy {
  windowDays: number;
  /** the processor's percentage fee on the original payment (PayPal keeps it on refunds) */
  feePercent: number;
  /** the processor's fixed fee on the original payment, minor units */
  feeFixedMinor: number;
}

export const DEFAULT_REFUND_POLICY: RefundPolicy = { windowDays: 14, feePercent: 4.9, feeFixedMinor: 35 };

export interface RefundQuoteInput {
  priceMinor: number;
  grantedCredits: number;
  /** credits of this payment still unused (the caller caps it at the purse's paid credits) */
  unusedCredits: number;
  /** already refunded (completed) from this payment */
  refundedMinor: number;
  /** asked for but not yet finished */
  pendingMinor: number;
  paidAt: Date;
  now?: Date;
  policy?: RefundPolicy;
}

export type RefundRefusal = "window_closed" | "all_used" | "below_fee" | "nothing_left";

export interface RefundQuote {
  ok: boolean;
  reason?: RefundRefusal;
  maxMinor: number;
  unusedCredits: number;
  unusedValueMinor: number;
  feeMinor: number;
  windowEndsAt: string;
}

const int = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

export function processorFee(priceMinor: number, p: RefundPolicy = DEFAULT_REFUND_POLICY): number {
  return Math.ceil((int(priceMinor) * Math.max(0, p.feePercent)) / 100) + int(p.feeFixedMinor);
}

export function refundQuote(i: RefundQuoteInput): RefundQuote {
  const p = i.policy ?? DEFAULT_REFUND_POLICY;
  const now = i.now ?? new Date();
  const ends = new Date(i.paidAt.getTime() + int(p.windowDays) * 86_400_000);
  const price = int(i.priceMinor);
  const granted = int(i.grantedCredits);
  const unused = Math.min(int(i.unusedCredits), granted);
  /* the value of what is left, rounded down; the fee is taken once — the first refund of a payment bears it */
  const value = granted > 0 ? Math.floor((price * unused) / granted) : 0;
  const fee = int(i.refundedMinor) > 0 ? 0 : processorFee(price, p);
  const base = { unusedCredits: unused, unusedValueMinor: value, feeMinor: fee, windowEndsAt: ends.toISOString() };
  if (now.getTime() > ends.getTime()) return { ok: false, reason: "window_closed", maxMinor: 0, ...base };
  if (unused <= 0) return { ok: false, reason: "all_used", maxMinor: 0, ...base };
  const left = Math.max(0, price - int(i.refundedMinor) - int(i.pendingMinor));
  if (left <= 0) return { ok: false, reason: "nothing_left", maxMinor: 0, ...base };
  const max = Math.min(left, value - fee - int(i.pendingMinor));
  if (max <= 0) return { ok: false, reason: "below_fee", maxMinor: 0, ...base };
  return { ok: true, maxMinor: max, ...base };
}

export function cleanPolicy(raw: unknown, fallback: RefundPolicy = DEFAULT_REFUND_POLICY): RefundPolicy {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<RefundPolicy>;
  const num = (v: unknown, fb: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(max, v) : fb);
  return {
    windowDays: Math.floor(num(o.windowDays, fallback.windowDays, 365)),
    feePercent: num(o.feePercent, fallback.feePercent, 20),
    feeFixedMinor: Math.floor(num(o.feeFixedMinor, fallback.feeFixedMinor, 500)),
  };
}
