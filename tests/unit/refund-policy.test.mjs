import { test } from "node:test";
import assert from "node:assert/strict";
import { refundQuote, processorFee, cleanPolicy, DEFAULT_REFUND_POLICY } from "../../src/lib/server/payments/refund-policy.ts";

const paidAt = new Date("2026-12-10T10:00:00Z");
const now = new Date("2026-12-12T10:00:00Z");
const base = { priceMinor: 499, grantedCredits: 399, refundedMinor: 0, pendingMinor: 0, paidAt, now };

test("PayPal's fee on €4.99 is kept back (4.9% + €0.35 → 60 cents)", () => {
  assert.equal(processorFee(499), 25 + 35);
});

test("nothing used: everything back except the processor's fee", () => {
  const q = refundQuote({ ...base, unusedCredits: 399 });
  assert.equal(q.ok, true);
  assert.equal(q.maxMinor, 499 - 60);
});

test("used credits are never paid back: only what is left, minus the fee", () => {
  const q = refundQuote({ ...base, unusedCredits: 99 }); // 300 of 399 spent
  assert.equal(q.unusedValueMinor, Math.floor((499 * 99) / 399)); // 123
  assert.equal(q.maxMinor, 123 - 60);
});

test("everything spent: no refund", () => {
  const q = refundQuote({ ...base, unusedCredits: 0 });
  assert.deepEqual([q.ok, q.reason, q.maxMinor], [false, "all_used", 0]);
});

test("a few credits left that do not cover the fee: no refund (the house never loses on a refund)", () => {
  const q = refundQuote({ ...base, unusedCredits: 40 }); // worth 50c < 60c fee
  assert.deepEqual([q.ok, q.reason], [false, "below_fee"]);
});

test("after the 14 days: no refund", () => {
  const q = refundQuote({ ...base, unusedCredits: 399, now: new Date("2026-12-24T10:00:01Z") });
  assert.deepEqual([q.ok, q.reason], [false, "window_closed"]);
});

test("the fee is taken once; a pending request is not counted twice; never above what was paid", () => {
  const second = refundQuote({ ...base, unusedCredits: 100, refundedMinor: 200 });
  assert.equal(second.feeMinor, 0);
  assert.equal(second.maxMinor, Math.min(299, Math.floor((499 * 100) / 399)));
  const pend = refundQuote({ ...base, unusedCredits: 399, pendingMinor: 100 });
  assert.equal(pend.maxMinor, 499 - 60 - 100);
  const over = refundQuote({ ...base, unusedCredits: 9999 });
  assert.ok(over.maxMinor <= 499);
});

test("the founder's settings are cleaned and bounded", () => {
  assert.deepEqual(cleanPolicy({ windowDays: 30, feePercent: 3.4, feeFixedMinor: 35 }), { windowDays: 30, feePercent: 3.4, feeFixedMinor: 35 });
  assert.deepEqual(cleanPolicy({ windowDays: -1, feePercent: "x" }), DEFAULT_REFUND_POLICY);
});
