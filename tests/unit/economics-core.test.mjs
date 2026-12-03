import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../src/lib/economics-core.ts";
import { costMicro } from "../../src/lib/server/usage-parse.ts";

const price = { inputPerMtokMicro: 100_000, outputPerMtokMicro: 400_000 }; // $0.10 / $0.40 per 1M tokens

test("the default law is exactly 2× actual provider cost", () => {
  const cost = costMicro({ inputTokens: 1500, outputTokens: 300, cachedTokens: null, reasoningTokens: null }, price);
  const q = E.quoteOperation(cost, "codex_chat");
  assert.equal(q.priceMicroUsd, cost * 2);
});

test("inexpensive operations are charged fractions, never a whole credit", () => {
  const cost = costMicro({ inputTokens: 1500, outputTokens: 300, cachedTokens: null, reasoningTokens: null }, price); // 270 µUSD
  const q = E.quoteOperation(cost, "codex_chat");
  assert.ok(q.microCredits > 0 && q.microCredits < E.MICRO_CREDIT / 100, `${q.microCredits}`);
  assert.equal(q.microCredits, Math.round((cost * 2 * E.MICRO_CREDIT) / 100_000));
});

test("a floor protects dust and zero cost stays zero", () => {
  assert.equal(E.quoteOperation(0, "x").microCredits, 0);
  assert.equal(E.quoteOperation(1, "x").microCredits, E.DEFAULT_ECONOMICS.minChargeMicroCredits);
});

test("founder-configurable multiplier and infrastructure charge", () => {
  const cfg = E.parseEconomics({ rule: { mode: "multiplier", multiplier: 3 }, infrastructureMicroUsd: 50, infrastructureByOperation: { dream_book: 500 } });
  assert.equal(E.quoteOperation(1000, "chat", "universal", cfg).priceMicroUsd, 3 * 1050);
  assert.equal(E.quoteOperation(1000, "dream_book", "universal", cfg).priceMicroUsd, 3 * 1500);
});

test("sovereign: visitor's own credentials, no markup, no per-use charge", () => {
  const q = E.quoteOperation(5000, "dream_book", "sovereign");
  assert.equal(q.microCredits, 0); assert.equal(q.priceMicroUsd, 0); assert.equal(q.byok, true);
  assert.deepEqual(E.SOVEREIGN_PLANS.map((p) => [p.id, p.priceCents]), [["sovereign_monthly", 799], ["sovereign_annual", 7900]]);
});

test("reserve an upper bound, settle against actual usage, return the rest", () => {
  const est = E.estimateCostMicroUsd({ inputChars: 6000, maxOutputTokens: 1200 }, price);
  const hold = E.planReservation(est, "dream_book", "universal");
  const actualCost = costMicro({ inputTokens: 1700, outputTokens: 500, cachedTokens: null, reasoningTokens: null }, price);
  const s = E.settle(hold.holdMicroCredits, actualCost, "dream_book", "universal");
  assert.ok(s.consumedMicroCredits < hold.holdMicroCredits);
  assert.equal(s.consumedMicroCredits + s.returnedMicroCredits, hold.holdMicroCredits);
  assert.equal(s.absorbedMicroCredits, 0);
});

test("an overrun is absorbed by the platform, never billed past the hold", () => {
  const s = E.settle(1000, 1_000_000, "x", "universal");
  assert.equal(s.consumedMicroCredits, 1000);
  assert.ok(s.absorbedMicroCredits > 0);
});

test("usage not reported: nothing is guessed — the hold is returned in full", () => {
  const s = E.settle(5000, null, "x", "universal");
  assert.equal(s.consumedMicroCredits, 0); assert.equal(s.returnedMicroCredits, 5000);
});

test("global protection: per-operation cap, user daily cap, global provider-cost cap", () => {
  const cfg = E.parseEconomics({ perOperationCapMicroCredits: 5000, perUserDailyCapMicroCredits: 20000, globalDailyProviderCostCapMicroUsd: 10_000_000 });
  assert.equal(E.quoteOperation(10_000_000, "x", "universal", cfg).capped, true);
  const hold = E.planReservation(2000, "x", "universal", cfg);
  assert.equal(E.checkLimits({ userTodayMicroCredits: 0, globalTodayProviderCostMicroUsd: 0 }, hold, cfg).ok, true);
  assert.equal(E.checkLimits({ userTodayMicroCredits: 19990, globalTodayProviderCostMicroUsd: 0 }, hold, cfg).reason, "user_daily_cap");
  assert.equal(E.checkLimits({ userTodayMicroCredits: 0, globalTodayProviderCostMicroUsd: 9_999_000 }, hold, cfg).reason, "global_cost_cap");
});

test("malformed founder config falls back to the law, never breaks", () => {
  const cfg = E.parseEconomics({ rule: { mode: "evil" }, creditValueMicroUsd: -5, reserveSafety: 9999, infrastructureByOperation: { "../x": 1 } });
  assert.equal(cfg.rule.mode, "multiplier");
  assert.equal(cfg.creditValueMicroUsd, E.DEFAULT_ECONOMICS.creditValueMicroUsd);
  assert.equal(cfg.reserveSafety, E.DEFAULT_ECONOMICS.reserveSafety);
  assert.deepEqual(cfg.infrastructureByOperation, {});
});
