import test from "node:test";
import assert from "node:assert/strict";
import { parseFindings, stagePrompt, toneOf, trailMarkdown } from "../../src/lib/mirror/hyperx-board.ts";

test("parseFindings reads tagged lines, drops lead-ins and markup", () => {
  const a = [
    "Here is what the evidence says:",
    "1. **[Established]** Light bends around mass, confirmed in 1919 and since.",
    "- [Uncertain] The size of the effect near compact objects is still debated.",
    "### Notes",
    "A plain untagged finding that is long enough to count.",
    "ok",
  ].join("\n");
  const f = parseFindings(a);
  assert.equal(f.length, 3);
  assert.deepEqual(f[0], { tag: "Established", text: "Light bends around mass, confirmed in 1919 and since." });
  assert.equal(f[1].tag, "Uncertain");
  assert.equal(f[2].tag, null);
});

test("parseFindings never invents: empty in, empty out; capped", () => {
  assert.deepEqual(parseFindings(""), []);
  assert.deepEqual(parseFindings(undefined), []);
  const many = Array.from({ length: 20 }, (_, i) => `[Uncertain] finding number ${i} with enough words`).join("\n");
  assert.equal(parseFindings(many).length, 8);
});

test("toneOf maps only what the answer said", () => {
  assert.equal(toneOf("Established"), "established");
  assert.equal(toneOf("speculative"), "speculative");
  assert.equal(toneOf("Feasible"), "other");
  assert.equal(toneOf(null), null);
});

test("stagePrompt leads with the question and carries only the right stages", () => {
  const carried = [
    { stage: "evidence", text: "E1 text", tag: "Established" },
    { stage: "hypotheses", text: "H1 text", tag: "Speculative" },
  ];
  const h = stagePrompt("hypotheses", "  why is the sky dark at night  ", carried);
  assert.match(h, /^\[Hypotheses\] .*why is the sky dark at night/);
  assert.match(h, /E1 text/);
  assert.doesNotMatch(h, /H1 text/);
  const x = stagePrompt("experiments", "q", carried);
  assert.match(x, /H1 text/);
  assert.doesNotMatch(x, /E1 text/);
  assert.match(stagePrompt("evidence", "q", []), /never invent one/);
});

test("trailMarkdown is compiled from the board alone", () => {
  const names = { question: "Question", evidence: "Evidence", hypotheses: "Hypotheses", counterarguments: "Counterarguments", experiments: "Experiments", trail: "Research trail" };
  const md = trailMarkdown("My question", [{ stage: "evidence", question: "My question", at: 1, findings: [{ tag: "Uncertain", text: "something found here" }] }], [{ stage: "evidence", text: "carried thing", tag: null }], names);
  assert.match(md, /^# My question/);
  assert.match(md, /## Evidence/);
  assert.match(md, /- \[Uncertain\] something found here/);
  assert.match(md, /## Carried forward/);
});
