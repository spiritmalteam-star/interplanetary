import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAkashic, parseAkashicPolicy, effectiveSpendMicro, DEFAULT_AKASHIC_POLICY as D } from "../../src/lib/akashic-policy-core.ts";

const u = (o = {}) => ({ userRequests24h: 0, requestsToday: 0, requestsMonth: 0, pricedSpendTodayMicro: null, pricedSpendMonthMicro: null, unpricedRequestsToday: 0, unpricedRequestsMonth: 0, ...o });

test("a visitor under every limit is allowed", () => assert.equal(evaluateAkashic(D, u({ userRequests24h: 59 })).ok, true));
test("per-visitor allowance blocks with an honest, free-framed reason", () => {
  const v = evaluateAkashic(D, u({ userRequests24h: 60 }));
  assert.equal(v.reason, "user_daily"); assert.match(v.message, /free/i);
});
test("shared request caps need no price at all", () => {
  assert.equal(evaluateAkashic(D, u({ requestsToday: D.dailyRequestsCap })).reason, "daily_requests");
  assert.equal(evaluateAkashic(D, u({ requestsMonth: D.monthlyRequestsCap })).reason, "monthly_requests");
});
test("UNKNOWN cost is never free: unpriced requests are counted at the assumed price", () => {
  const p = { ...D, dailyRequestsCap: 1e9, monthlyRequestsCap: 1e9, dailyBudgetMicro: 3_000_000, assumedCostPerRequestMicro: 3_000 };
  assert.equal(evaluateAkashic(p, u({ unpricedRequestsToday: 999 })).ok, true);   // 2.997M < 3M
  assert.equal(evaluateAkashic(p, u({ unpricedRequestsToday: 1000 })).reason, "daily_budget"); // 3.0M
  assert.equal(effectiveSpendMicro(null, 2, 5), 10);
});
test("priced and unpriced spend add together", () => {
  const p = { ...D, dailyRequestsCap: 1e9, dailyBudgetMicro: 10_000 };
  assert.equal(evaluateAkashic(p, u({ pricedSpendTodayMicro: 7_000, unpricedRequestsToday: 1 })).reason, "daily_budget"); // 7000 + 3000
});
test("a null budget only when the founder explicitly writes null; defaults are bounded", () => {
  assert.notEqual(parseAkashicPolicy({}).dailyBudgetMicro, null);
  assert.equal(parseAkashicPolicy({ dailyBudgetMicro: null }).dailyBudgetMicro, null);
  assert.deepEqual(parseAkashicPolicy(null), D);
  assert.equal(parseAkashicPolicy({ perUserDaily: -5 }).perUserDaily, D.perUserDaily);
});

import { AKASHIC_HOLD_OPERATION, AKASHIC_UNAVAILABLE_MESSAGE } from "../../src/lib/akashic-policy-core.ts";
test("a reservation hold is unpriced, so it counts at the assumed price (never free)", () => {
  const p = { ...D, dailyRequestsCap: 1e9, monthlyRequestsCap: 1e9, dailyBudgetMicro: 6_000, assumedCostPerRequestMicro: 3_000 };
  assert.equal(AKASHIC_HOLD_OPERATION, "akashic_hold");
  // two concurrent holds already fill a 6,000 budget → the third is refused
  assert.equal(evaluateAkashic(p, u({ unpricedRequestsToday: 1 })).ok, true);
  assert.equal(evaluateAkashic(p, u({ unpricedRequestsToday: 2 })).reason, "daily_budget");
});
test("the unavailable message is transparent and says Akashic stays free", () => assert.match(AKASHIC_UNAVAILABLE_MESSAGE, /free/i));
