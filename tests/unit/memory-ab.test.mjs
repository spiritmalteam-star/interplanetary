import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as A from "../../src/lib/memory-ab.ts";

const ledger = "/tmp/claude-0/-home-claude/560b1e39-bbd6-53ab-9fa3-adc578de8f02/scratchpad/book/ledger.txt";
const have = fs.existsSync(ledger);
const pages = have ? fs.readFileSync(ledger, "utf8").split("\f").map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s.length > 200) : [];

test("arms differ only by what they carry; window is bounded", { skip: !have }, () => {
  const mem = A.buildMemoryFromPages(pages.slice(0, 60), "A book of recipes for things that cannot be eaten.");
  const ctx = Object.fromEntries(A.ARMS.map((a) => [a, A.contextFor(a, pages.slice(0, 60), "x", "What does the grandfather's watch do?", mem)]));
  assert.ok(ctx.B.length > ctx.A.length);
  assert.ok(!/THE JOURNEY/.test(ctx.A) && /THE JOURNEY/.test(ctx.B) && /THE JOURNEY/.test(ctx.C));
  assert.ok(!/THE THREAD/.test(ctx.C));
  for (const a of A.ARMS) assert.ok(ctx[a].length < 7200, `${a} ${ctx[a].length}`);
  console.log(JSON.stringify(Object.fromEntries(A.ARMS.map((a) => [a, ctx[a].length]))));
});

test("recall scoring", () => {
  const probes = [{ q: "q1", re: "day early|yesterday" }, { q: "q2", re: "thief" }, { q: "q3", re: "ash" }];
  assert.deepEqual(A.scoreRecall(["It runs a day early.", "UNKNOWN", "taste of ash"], probes), { correct: 2, unknown: 1, total: 3 });
});

test("generation metrics see a tic-ridden text", () => {
  const bad = "It was not a door, but a promise. ".repeat(20);
  assert.ok(A.genMetrics(bad, ["something else entirely about orchards and ferries"]).ticsPer1k > 20);
});

test("judge output parses strictly", () => {
  const good = '{"X":{"continuity":4,"freshness":3,"voice":4,"progression":2},"Y":{"continuity":5,"freshness":4,"voice":4,"progression":3},"note":"ok"}';
  assert.ok(A.parseJudge("sure " + good));
  assert.equal(A.parseJudge('{"X":{"continuity":9}}'), null);
  assert.equal(A.parseJudge("nope"), null);
});
