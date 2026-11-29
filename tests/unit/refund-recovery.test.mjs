import test from "node:test";
import assert from "node:assert/strict";
import { planRefundRecovery as p } from "../../src/lib/server/refund-recovery.ts";
const base = { grantedCredits: 1000, purchaseCents: 1000, alreadyRecoveredCredits: 0, alreadyExceptionCredits: 0, paidBalance: 1000 };

test("full refund recovers everything unspent", () => {
  const r = p({ ...base, refundedCumulativeCents: 1000 });
  assert.deepEqual([r.targetCredits, r.recoverableCredits, r.exceptionCredits], [1000, 1000, 0]);
});
test("partial refund is proportional", () => {
  assert.equal(p({ ...base, refundedCumulativeCents: 250 }).recoverableCredits, 250);
});
test("sequence of partial refunds never exceeds the grant and never double-recovers", () => {
  let rec = 0, exc = 0;
  for (const cum of [333, 333, 666, 999, 1000, 1000]) { // duplicates and growth, cents
    const r = p({ grantedCredits: 1000, purchaseCents: 1000, refundedCumulativeCents: cum, alreadyRecoveredCredits: rec, alreadyExceptionCredits: exc, paidBalance: 1000 - rec });
    rec += r.recoverableCredits; exc += r.exceptionCredits;
  }
  assert.equal(rec, 1000); assert.equal(exc, 0);
});
test("rounding is floor: three thirds of 100 credits over 3 cents never exceeds 100", () => {
  let rec = 0;
  for (const cum of [1, 2, 3]) { const r = p({ grantedCredits: 100, purchaseCents: 3, refundedCumulativeCents: cum, alreadyRecoveredCredits: rec, alreadyExceptionCredits: 0, paidBalance: 100 - rec }); rec += r.recoverableCredits; }
  assert.equal(rec, 100);
});
test("consumed credits become an exception, balance never forced negative", () => {
  const r = p({ ...base, refundedCumulativeCents: 1000, paidBalance: 300 });
  assert.deepEqual([r.recoverableCredits, r.exceptionCredits], [300, 700]);
  const again = p({ ...base, refundedCumulativeCents: 1000, paidBalance: 0, alreadyRecoveredCredits: 300, alreadyExceptionCredits: 700 });
  assert.deepEqual([again.owedCredits, again.recoverableCredits, again.exceptionCredits], [0, 0, 0]);
});
test("zero paid balance: whole amount is an exception", () => {
  const r = p({ ...base, refundedCumulativeCents: 500, paidBalance: 0 });
  assert.deepEqual([r.recoverableCredits, r.exceptionCredits], [0, 500]);
});
test("over-refund is capped at what was paid", () => {
  assert.equal(p({ ...base, refundedCumulativeCents: 99999 }).targetCredits, 1000);
});
test("invalid inputs are refused, not guessed", () => {
  for (const bad of [{ purchaseCents: 0 }, { grantedCredits: -1 }, { refundedCumulativeCents: 1.5 }, { paidBalance: NaN }]) assert.equal(p({ ...base, refundedCumulativeCents: 10, ...bad }).ok, false);
});
test("large amounts stay exact (BigInt)", () => {
  const r = p({ grantedCredits: 9_000_000_000, purchaseCents: 9_000_000_001, refundedCumulativeCents: 9_000_000_001, alreadyRecoveredCredits: 0, alreadyExceptionCredits: 0, paidBalance: 9_000_000_000 });
  assert.equal(r.targetCredits, 9_000_000_000);
});
