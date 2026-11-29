/* ------------------------------------------------------------------ */
/*  REFUND RECOVERY — the pure arithmetic (decision #7).               */
/*                                                                     */
/*  Given what a purchase granted and how much of it has been refunded */
/*  (cumulative, as Stripe reports it), decide how many credits are    */
/*  owed back and how many of those can actually be recovered.         */
/*                                                                     */
/*  Laws:                                                              */
/*   · proportional: target = floor(granted × refunded ÷ paid), the    */
/*     refunded amount capped at what was paid (BigInt, no float);     */
/*   · cumulative: what was already recovered or already written off   */
/*     as an exception is subtracted, so a replayed or repeated        */
/*     notification can never recover the same credits twice;          */
/*   · never negative: only the PAID pool is touched and never below   */
/*     zero; the unrecoverable remainder is an EXCEPTION (credits that */
/*     were already consumed), recorded, not forced;                   */
/*   · floor rounding: the sum over any sequence of refunds can never  */
/*     exceed what the purchase granted.                               */
/* ------------------------------------------------------------------ */

export interface RecoveryInput {
  grantedCredits: number;
  purchaseCents: number;
  refundedCumulativeCents: number;
  alreadyRecoveredCredits: number;
  alreadyExceptionCredits: number;
  paidBalance: number;
}

export interface RecoveryPlan {
  ok: boolean;
  reason?: "invalid";
  targetCredits: number;
  owedCredits: number;
  recoverableCredits: number;
  exceptionCredits: number;
}

const nonNegInt = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function planRefundRecovery(i: RecoveryInput): RecoveryPlan {
  const bad: RecoveryPlan = { ok: false, reason: "invalid", targetCredits: 0, owedCredits: 0, recoverableCredits: 0, exceptionCredits: 0 };
  if (![i.grantedCredits, i.purchaseCents, i.refundedCumulativeCents, i.alreadyRecoveredCredits, i.alreadyExceptionCredits, i.paidBalance].every(nonNegInt)) return bad;
  if (i.purchaseCents === 0) return bad;
  const refunded = BigInt(Math.min(i.refundedCumulativeCents, i.purchaseCents));
  const target = Number((BigInt(i.grantedCredits) * refunded) / BigInt(i.purchaseCents));
  const owed = Math.max(0, target - i.alreadyRecoveredCredits - i.alreadyExceptionCredits);
  const recoverable = Math.min(owed, i.paidBalance);
  return { ok: true, targetCredits: target, owedCredits: owed, recoverableCredits: recoverable, exceptionCredits: owed - recoverable };
}
