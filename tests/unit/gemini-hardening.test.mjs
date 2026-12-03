import test from "node:test";
import assert from "node:assert/strict";
import { geminiReasoningEffort } from "../../src/lib/model-allocation.ts";

test("flash rung gets low reasoning effort; lite and Z.ai are untouched", () => {
  assert.equal(geminiReasoningEffort("gemini", "gemini-3.5-flash"), "low");
  assert.equal(geminiReasoningEffort("gemini", "gemini-3.1-flash-lite"), undefined);
  assert.equal(geminiReasoningEffort("zai-cloud", "glm-4.5-flash"), undefined);
});
