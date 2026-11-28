import test from "node:test";
import assert from "node:assert/strict";
import { parseProviderUsage, usageFromSseLine, costMicro } from "../../src/lib/server/usage-parse.ts";

test("provider usage is read, never invented", () => {
  assert.equal(parseProviderUsage(undefined), null);
  assert.equal(parseProviderUsage({}), null);
  assert.deepEqual(parseProviderUsage({ prompt_tokens: 10, completion_tokens: 5 }),
    { inputTokens: 10, outputTokens: 5, cachedTokens: null, reasoningTokens: null });
  const d = parseProviderUsage({ prompt_tokens: 100, completion_tokens: 50,
    prompt_tokens_details: { cached_tokens: 40 }, completion_tokens_details: { reasoning_tokens: 20 } });
  assert.equal(d.cachedTokens, 40); assert.equal(d.reasoningTokens, 20);
  assert.equal(parseProviderUsage({ prompt_tokens: -1, completion_tokens: "x" }), null);
});
test("SSE usage line", () => {
  assert.equal(usageFromSseLine('data: {"choices":[{"delta":{"content":"hi"}}]}'), null);
  assert.equal(usageFromSseLine("data: [DONE]"), null);
  assert.equal(usageFromSseLine('data: {"usage":{"prompt_tokens":7,"completion_tokens":3}}').outputTokens, 3);
  assert.equal(usageFromSseLine("data: {broken usage"), null);
});
test("cost is integer micro-USD: $4/M in, $8/M out (illustrative)", () => {
  const price = { inputPerMtokMicro: 4_000_000, outputPerMtokMicro: 8_000_000 };
  assert.equal(costMicro({ inputTokens: 1_000_000, outputTokens: 0, cachedTokens: null, reasoningTokens: null }, price), 4_000_000);
  assert.equal(costMicro({ inputTokens: 1000, outputTokens: 500, cachedTokens: null, reasoningTokens: null }, price), 8000);
  assert.equal(costMicro({ inputTokens: null, outputTokens: null, cachedTokens: null, reasoningTokens: null }, price), null);
});
test("cached tokens use their own rate and cannot exceed input", () => {
  const price = { inputPerMtokMicro: 4_000_000, outputPerMtokMicro: 8_000_000, cachedInputPerMtokMicro: 1_000_000 };
  assert.equal(costMicro({ inputTokens: 1_000_000, outputTokens: 0, cachedTokens: 500_000, reasoningTokens: null }, price), 2_500_000);
  assert.equal(costMicro({ inputTokens: 1000, outputTokens: 0, cachedTokens: 9999, reasoningTokens: null }, price), 1000);
});
