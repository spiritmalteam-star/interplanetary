import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quickWords } from "../../src/lib/server/quick-words.ts";
import { branchesFrom, looseObject } from "../../src/lib/orb/cables.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const enc = new TextEncoder();
const line = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;
const TREE = '{"topic":"Ëndrra","branches":[{"title":"Thellë","steps":["Pse?","Si?"]}]}';
/* bytes cut anywhere, even inside a letter */
const stream = (text, { cut = 7, hang = false, log = [] } = {}) => {
  const bytes = enc.encode([...text].map(line).join("") + (hang ? "" : "data: [DONE]"));
  return new Response(new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += cut) c.enqueue(bytes.slice(i, i + cut));
      if (!hang) c.close();
    },
    cancel() { log.push("stopped"); },
  }));
};

test("the streamed pieces become one readable tree, however the bytes are cut", async () => {
  const raw = await quickWords({ create: async () => assert.fail("the slow door"), createStream: async () => stream(TREE) }, {}, 2000);
  assert.equal(raw, TREE);
  assert.equal(branchesFrom(looseObject(raw)).topic, "Ëndrra");
});
test("a voice that never ends is stopped at the deadline and its words are kept", async () => {
  const log = [];
  assert.equal(await quickWords({ create: async () => ({}), createStream: async () => stream("abc", { hang: true, log }) }, {}, 60), "abc");
  assert.deepEqual(log, ["stopped"]);
});
test("a voice that never opens gives nothing, and one that opens too late is stopped", async () => {
  const log = [];
  const late = () => new Promise((r) => setTimeout(() => r(stream("abc", { hang: true, log })), 60));
  assert.equal(await quickWords({ create: async () => ({}), createStream: late }, {}, 20), "");
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(log, ["stopped"]);
});
test("a refusal is thrown; a sky without a stream answers whole", async () => {
  await assert.rejects(quickWords({ create: async () => ({}), createStream: async () => { throw new Error("429"); } }, {}, 500), /429/);
  assert.equal(await quickWords({ create: async () => ({ choices: [{ message: { content: "whole" } }] }) }, {}, 500), "whole");
});
test("branches, the learning tree and the orb's lines all read the stream", () => {
  for (const d of ["branches", "grow", "cables"]) {
    const src = read(`src/app/api/orb/${d}/route.ts`);
    assert.match(src, /quickWords\(/);
    assert.doesNotMatch(src, /completions\.create\(/);
  }
});
test("the founder's songs and older credit ledger never ask for credits", () => {
  assert.match(read("src/app/api/music/generate/route.ts"), /!free && wallet\.total < cost/);
  assert.match(read("src/lib/server/music/job.ts"), /isKeeperFree\(u\)\) return true/);
  assert.match(read("src/lib/server/meter.ts"), /creditsEnforced\(\) && !keeperFree/);
});
