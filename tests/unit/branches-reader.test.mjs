import test from "node:test";
import assert from "node:assert/strict";
import { branchesFrom, growthFrom, looseObject } from "../../src/lib/orb/cables.ts";

const good = { topic: "The Higgs field", branches: [{ title: "Deeper", steps: ["Why does mass exist?", "What is a boson?"] }] };

test("the branches are read whatever wrapping the answer comes in", () => {
  const variants = [
    JSON.stringify(good),
    "```json\n" + JSON.stringify(good) + "\n```",
    "Here are your paths: " + JSON.stringify(good) + " Enjoy.",
    "[" + JSON.stringify(good) + "]",
    JSON.stringify(good).replace(/\]\}\]\}$/, "],}],}"),
    JSON.stringify(good).replace(/"/g, (q, i) => (i % 2 ? "“" : "”")).replace(/[“”]/g, '"'),
  ];
  for (const v of variants) assert.equal(branchesFrom(looseObject(v), "x")?.topic, "The Higgs field", v.slice(0, 40));
});

test("a list of branches without a topic line keeps the visitor's own subject", () => {
  const t = branchesFrom(looseObject(JSON.stringify(good.branches)), "What is the Higgs field and why does it matter");
  assert.equal(t.branches.length, 1);
  assert.equal(t.topic, "What is the Higgs field and");
});

test("other names for the same parts are understood; nothing is invented", () => {
  const t = branchesFrom(looseObject('{"subject":"Mass","paths":[{"name":"Applied","questions":[{"question":"How is mass measured?"}]}]}'));
  assert.deepEqual(t, { topic: "Mass", branches: [{ title: "Applied", steps: ["How is mass measured?"] }] });
  assert.equal(branchesFrom(looseObject("I cannot help with that.")), null);
  assert.equal(branchesFrom(looseObject('{"topic":"x","branches":[{"title":"y","steps":[]}]}')), null, "a branch with no questions is no branch");
});

test("a grown answer is read kindly too", () => {
  const g = growthFrom(looseObject('Sure! ```json\n{"title":"Mass","answer":"Mass is how strongly something resists a change in motion, and it arises in part from the Higgs field.","questions":["What gives protons mass?",],}\n```'));
  assert.equal(g.title, "Mass");
  assert.equal(g.questions.length, 1);
});
