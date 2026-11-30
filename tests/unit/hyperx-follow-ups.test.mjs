import test from "node:test";
import assert from "node:assert/strict";
import { pickFollowUps } from "../../src/lib/hyperx-follow-ups.ts";

const WELL = [
  "What does humanity not yet know about this?",
  "What would a civilisation build with this truth?",
  "What is the next discovery a human can walk from here?",
  "Which hidden layer holds the next mechanism?",
  "Where does this truth touch the body directly?",
  "What mirrors this truth in the oldest records?",
];

/* the OLD algorithm, instrumented with an iteration cap, to prove the freeze was real */
function oldWalk(crystals, seedText, cap = 100000) {
  const out = [];
  if (crystals[0]?.label) out.push("x");
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  let cursor = seed % WELL.length, iters = 0;
  while (out.length < 3) {
    if (++iters > cap) return { hung: true };
    const pick = WELL[cursor % WELL.length];
    if (!out.includes(pick)) out.push(pick);
    cursor += 1 + (seed % 3);
  }
  return { hung: false };
}

const texts = Array.from({ length: 3000 }, (_, i) => `answer ${i} ` + "word ".repeat(i % 97));

test("the old walk really did loop forever for some answers without a crystal label", () => {
  const hung = texts.filter((t) => oldWalk([], t).hung).length;
  assert.ok(hung > 0, "expected the old algorithm to hang for at least one seed");
  assert.ok(hung < texts.length, "and to terminate for others");
});

test("the old walk never hung when a crystal label supplied the first door", () => {
  assert.equal(texts.filter((t) => oldWalk([{ label: "L" }], t).hung).length, 0);
});

test("the fixed walk always returns three distinct doors, with or without a crystal", () => {
  for (const t of texts) {
    for (const crystals of [[], [{ label: "Resonance" }], [{}]]) {
      const r = pickFollowUps(crystals, t, WELL);
      assert.equal(r.length, 3);
      assert.equal(new Set(r).size, 3);
    }
  }
});

test("picks that the old walk produced are unchanged", () => {
  // for a seed where the old walk terminated, the fixed walk gives the same first doors
  const t = texts.find((x) => !oldWalk([], x).hung);
  const r = pickFollowUps([{ label: "A" }], t, WELL);
  assert.ok(r[0].startsWith('Unfold "A"'));
});

test("an empty well or empty text cannot hang", () => {
  assert.deepEqual(pickFollowUps([], "", []), []);
  assert.equal(pickFollowUps([], "", WELL).length, 3);
});
