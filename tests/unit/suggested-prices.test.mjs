import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SUGGESTED_PRICES, NEW_CREDIT_MICRO_USD, PRICE_MULTIPLIER } from "../../src/lib/suggested-prices.ts";

test("suggested prices are whole micro-USD per million tokens, as the price book accepts", () => {
  for (const p of SUGGESTED_PRICES) {
    for (const v of [p.inputPerMtokMicro, p.outputPerMtokMicro]) assert.ok(Number.isInteger(v) && v >= 0, `${p.model}`);
    assert.ok(p.source.startsWith("https://"));
  }
  assert.equal(NEW_CREDIT_MICRO_USD, 1000, "1 credit = $0.001");
  assert.equal(PRICE_MULTIPLIER, 2, "the law: 2x real cost");
});

test("the measuring glass is read-only and founder-only", () => {
  const src = readFileSync("src/app/api/admin/founder/cost-report/route.ts", "utf8");
  assert.match(src, /isAdminRequest\(req\)/);
  assert.doesNotMatch(src, /\.(create|update|upsert|delete)\(/);
});
