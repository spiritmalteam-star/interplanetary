import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAkashic, parseAkashicPolicy, DEFAULT_AKASHIC_POLICY } from "../../src/lib/akashic-policy-core.ts";

const u = (o = {}) => ({ userRequests24h: 0, spendTodayMicro: null, spendMonthMicro: null, ...o });

test("defaults: a visitor under the allowance is allowed", () => {
  assert.equal(evaluateAkashic(DEFAULT_AKASHIC_POLICY, u({ userRequests24h: 59 })).ok, true);
});
test("per-visitor allowance blocks with an honest reason", () => {
  const v = evaluateAkashic(DEFAULT_AKASHIC_POLICY, u({ userRequests24h: 60 }));
  assert.equal(v.ok, false); assert.equal(v.reason, "user_daily");
  assert.match(v.message, /free/i);
});
test("daily and monthly budgets block only when set and priced", () => {
  const p = { perUserDaily: 100, dailyBudgetMicro: 5_000_000, monthlyBudgetMicro: 50_000_000 };
  assert.equal(evaluateAkashic(p, u({ spendTodayMicro: 4_999_999 })).ok, true);
  assert.equal(evaluateAkashic(p, u({ spendTodayMicro: 5_000_000 })).reason, "daily_budget");
  assert.equal(evaluateAkashic(p, u({ spendMonthMicro: 50_000_000 })).reason, "monthly_budget");
});
test("unknown spend is never treated as zero-or-over: null does not block", () => {
  const p = { perUserDaily: 100, dailyBudgetMicro: 1, monthlyBudgetMicro: 1 };
  assert.equal(evaluateAkashic(p, u()).ok, true);
});
test("no budgets set means no budget block", () => {
  assert.equal(evaluateAkashic({ perUserDaily: 10, dailyBudgetMicro: null, monthlyBudgetMicro: null }, u({ spendTodayMicro: 1e12 })).ok, true);
});
test("policy parsing is defensive", () => {
  assert.deepEqual(parseAkashicPolicy(null), DEFAULT_AKASHIC_POLICY);
  assert.deepEqual(parseAkashicPolicy({ perUserDaily: -5, dailyBudgetMicro: "x", monthlyBudgetMicro: 7.9 }), { perUserDaily: 60, dailyBudgetMicro: null, monthlyBudgetMicro: 7 });
});
