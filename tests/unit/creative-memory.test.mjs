import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../../src/lib/creative-memory.ts";

function journey(n = 120) {
  let m = M.createMemory("book", "A gentle story about a cartographer who maps sounds, not lands.");
  m = M.setState(m, "Ines has reached the salt harbour and lost her brass compass.");
  m = M.declareRefrain(m, "the tide keeps its own ledger");
  m = M.decide(m, "Ines never speaks the harbourmaster's true name aloud");
  m = M.raise(m, "Who sent the sealed letter to the lighthouse?", "t-letter");
  for (let i = 0; i < n; i++) {
    m = M.closeUnit(m, { id: `c${i}`, title: `Chapter ${i + 1} — ${["The Orchard", "Glass Market", "Salt Harbour", "Quarry Choir", "Winter Ferry"][i % 5]}`, summary: `In chapter ${i + 1} Ines meets ${["Osei", "Mirelle", "Tove", "Anselm"][i % 4]} and ${["trades a song", "burns a map", "learns a tide-table", "loses a glove"][i % 4]}; thing${i} changes.`, ref: `pp.${i * 4 + 1}-${i * 4 + 4}` }, i);
    if (i % 17 === 0) m = M.raise(m, `Unanswered question number ${i} about the lamp-keeper`);
  }
  return M.rememberRecent(m, "Ines set the lantern on the pier and listened to the harbour breathing in the dark.");
}

test("memory stays bounded however long the journey", () => {
  const m = journey(500);
  assert.ok(m.units.length <= M.LIMITS.unitsKept);
  assert.ok(m.folded.length <= M.LIMITS.folded);
  assert.ok(JSON.stringify(m).length < 18000);
});

test("intention and present always travel; budget is respected", () => {
  const m = journey();
  const r = M.retrieve(m, "what happens at the quarry choir?", 1800);
  assert.ok(r.included.intention && r.included.state);
  assert.ok(r.chars <= 1800 + 120, `chars ${r.chars}`);
  assert.match(r.block, /cartographer who maps sounds/);
  assert.match(r.block, /JUST BEFORE/);
});

test("retrieval is selective: the query's own chapters are chosen, not the whole past", () => {
  const m = journey();
  const r = M.retrieve(m, "Mirelle and the glass market", 1800);
  assert.ok(r.included.units.length <= 6);
  assert.ok(r.included.units.length < m.units.length);
  assert.ok(r.included.units.some((id) => Number(id.slice(1)) % 5 === 1) , "a Glass Market chapter is present");
});

test("long-unresolved threads surface even when the query ignores them", () => {
  const m = journey();
  const r = M.retrieve(m, "describe the weather", 1800);
  assert.ok(r.included.open.includes("t-letter"));
  const m2 = M.resolve(m, "t-letter");
  assert.ok(!M.retrieve(m2, "the sealed letter lighthouse", 1800).included.open.includes("t-letter"));
});

test("chosen refrains are named as intentional, never as errors", () => {
  assert.match(M.retrieve(journey(), "x", 1800).block, /intentional repetition/);
  assert.ok(M.protectedFromMemory(journey()).some((s) => /tide keeps its own ledger/.test(s)));
});

test("the same machine serves every kind of creation", () => {
  for (const kind of ["music", "invention", "akashic", "science", "conversation"]) {
    let m = M.createMemory(kind, "intent");
    m = M.closeUnit(m, { id: "u1", title: "first", summary: "something happened" });
    m = M.raise(m, "an open question");
    const b = M.retrieve(m, "first", 1200).block;
    assert.match(b, new RegExp(M.UNIT_WORD[kind].unit, "i"));
  }
});

test("untrusted wire memory is re-shaped, bounded, and rejected when foreign", () => {
  assert.equal(M.parseMemory({ kind: "weapon" }), null);
  assert.equal(M.parseMemory("x"), null);
  const evil = { kind: "book", intention: "x".repeat(99999), units: Array.from({ length: 999 }, (_, i) => ({ id: "u" + i, title: "t", summary: "s".repeat(9999) })), open: Array.from({ length: 999 }, (_, i) => ({ text: "q" + i })) };
  const m = M.parseMemory(evil);
  assert.ok(m.intention.length <= M.LIMITS.intention);
  assert.ok(m.units.length <= M.LIMITS.unitsKept && m.open.length <= M.LIMITS.open);
  assert.ok(JSON.stringify(m).length < 20000);
});

test("retrieval is fast", () => {
  const m = journey(500);
  const t = performance.now();
  for (let i = 0; i < 200; i++) M.retrieve(m, "tide ledger harbour", 1800);
  assert.ok((performance.now() - t) / 200 < 3, "under 3 ms per retrieval");
});
