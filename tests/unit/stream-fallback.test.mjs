import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openStreamWithFallback, isLimitRefusal } from "../../src/lib/sky-fallback.ts";

const words = (t) => new Response(t);
const limit = () => Promise.reject(new Error("gemini stream 429: RESOURCE_EXHAUSTED"));

test("a healthy first sky answers and the second is never asked", async () => {
  let asked = 0;
  const res = await openStreamWithFallback(async () => words("g"), async () => (asked++, words("z")), { until: 0 });
  assert.equal(await res.text(), "g");
  assert.equal(asked, 0);
});

test("a spent limit is answered by the second sky, and the first one rests, then is asked again", async () => {
  const rest = { until: 0 };
  let t = 1000, first = 0;
  const go = () => openStreamWithFallback(() => (first++, limit()), async () => words("z"), rest, { now: () => t, restMs: 500 });
  assert.equal(await (await go()).text(), "z");
  assert.equal(await (await go()).text(), "z");
  assert.equal(first, 1);
  t = 1600;
  await go();
  assert.equal(first, 2);
});

test("any other refusal falls over too, without a rest", async () => {
  const rest = { until: 0 };
  const res = await openStreamWithFallback(() => Promise.reject(new Error("stream 400: bad")), async () => words("z"), rest);
  assert.equal(await res.text(), "z");
  assert.equal(rest.until, 0);
});

test("a first sky that will not open is not waited for; its late limit still sets the rest", async () => {
  const rest = { until: 0 };
  const slow = () => new Promise((_, no) => setTimeout(() => no(new Error("429")), 40));
  const res = await openStreamWithFallback(slow, async () => words("z"), rest, { openMs: 5 });
  assert.equal(await res.text(), "z");
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(rest.until > Date.now());
});

test("the visitor's own cancellation is never retried; if both skies fail the error is thrown", async () => {
  await assert.rejects(openStreamWithFallback(() => Promise.reject(new Error("aborted")), async () => words("z"), { until: 0 }, { isAbort: () => true }), /aborted/);
  await assert.rejects(openStreamWithFallback(limit, () => Promise.reject(new Error("zai down")), { until: 0 }), /zai down/);
});

test("limits are recognised, and books are never handed to another model", () => {
  assert.ok(isLimitRefusal(new Error("You exceeded your current quota")));
  assert.ok(!isLimitRefusal(new Error("stream 400")));
  const client = readFileSync(new URL("../../src/lib/zai-client.ts", import.meta.url), "utf8");
  assert.match(client, /if \(!second \|\| isStrictCreativeOperation\(currentAiOperation\(\)\)\) \{\s*return primary\.chat\.completions\.createStream!\(t\);/);
});
