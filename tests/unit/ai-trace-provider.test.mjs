import test from "node:test";
import assert from "node:assert/strict";
import { runWithAiTrace, noteServedModel, noteProviderUsage, lastServedProviderOf, lastServedModelOf } from "../../src/lib/server/ai-trace.ts";

test("the provider that answered last is the one named, Gemini then Z.ai fallback", async () => {
  const { state } = await runWithAiTrace(async () => {
    noteServedModel("gemini-3.5-flash", "gemini");
    noteServedModel("glm-4.6", "zai-cloud");
  });
  assert.equal(lastServedProviderOf(state), "zai-cloud");
  assert.equal(lastServedModelOf(state), "glm-4.6");
  assert.deepEqual(state.servedProviders, ["gemini", "zai-cloud"]);
});

test("an unnamed provider reads as null so the meter falls back to the default", async () => {
  const { state } = await runWithAiTrace(async () => { noteServedModel("glm-4.6"); });
  assert.equal(lastServedProviderOf(state), null);
  assert.equal(lastServedProviderOf(null), null);
});

test("usage still sums across calls", async () => {
  const { state } = await runWithAiTrace(async () => {
    noteProviderUsage({ inputTokens: 10, outputTokens: 5, cachedTokens: null, reasoningTokens: null });
    noteProviderUsage({ inputTokens: 1, outputTokens: 2, cachedTokens: null, reasoningTokens: null });
  });
  assert.equal(state.usage.inputTokens, 11);
  assert.equal(state.usage.outputTokens, 7);
});
