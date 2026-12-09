import test from "node:test";
import assert from "node:assert/strict";
import { assessProgression, extractRealizations, endingDeclarations, progressionNote, sanitizeDiscoveries } from "../../src/lib/semantic-progression.ts";
import { parseLedger, mergeLedger, ledgerBlock } from "../../src/lib/book-ledger.ts";
import { observe, guardianNote, sanitizeFindings } from "../../src/lib/creation-guardian.ts";
import { creativeRouting, CreativeModelUnavailableError, CREATIVE_PAUSED_CODE, isStrictCreativeOperation, setAllocationOverrides, NO_OVERRIDES, parseAllocationOverrides } from "../../src/lib/model-allocation.ts";

const filler = (n, seed) => Array.from({ length: n }, (_, i) => `${["Rain", "Salt", "Copper", "Moss", "Thread", "Lantern"][(i + seed) % 6]} gathered along the ${["wall", "ridge", "quay", "stair"][i % 4]} while the town counted its bells.`).join(" ");

/* The Terrace and the Thief defect: the same realization (he is the author of his own story),
   re-discovered through different environments and metaphors */
const FIRST = "On the terrace Tomas understood that he was the author of his own story, and that the pen had always been in his hand. " + filler(14, 1);
const AGAIN_1 = "In the cistern Tomas realized the story had always been written by him, that the ink was his own and the tale was never given to him. " + filler(14, 2);
const AGAIN_2 = "Under the bell he saw at last that he was the writer of his life, that the pages had only ever waited for his hand to move. " + filler(14, 3);

test("the same truth in new metaphors is recognised as a rediscovery (no exact wording needed)", () => {
  const r = assessProgression({ pages: [FIRST, filler(20, 4)], latest: AGAIN_1 + " " + AGAIN_2 });
  assert.equal(r.verdict, "loop");
  assert.ok(r.findings.some((f) => f.kind === "rediscovery"));
  assert.match(progressionNote(r.findings), /LIVED|lived/);
});

test("a spiral — the theme returns with a new person, place and consequence — is not flagged", () => {
  const spiral =
    "Months later Tomas understood again that the story was his to write, but now Ilvane, the ferrywoman, refused him: “You write it, and I pay for it,” she said, “the harbour burned because of your pages.” " +
    "“Then I will mend it,” Tomas said. “Mend it with what?” “With the ink I have left,” he said, and he returned to the quay at Corvo to pay for what he had written. " + filler(14, 5);
  const r = assessProgression({ pages: [FIRST, filler(20, 4)], latest: spiral });
  assert.notEqual(r.verdict, "loop");
  assert.equal(r.findings.filter((f) => f.kind === "rediscovery").length, 0);
});

test("a remembered discovery in the ledger is also guarded, not only text on earlier pages", () => {
  const discoveries = [{ understood: "the pen had always been in his own hand: he writes his own story", fulfilled: true }];
  const r = assessProgression({ pages: [filler(20, 1)], latest: AGAIN_1 + " " + AGAIN_2, discoveries });
  assert.equal(r.verdict, "loop");
});

test("a genuinely different understanding is progress, not rediscovery", () => {
  const other = "At the harbour Ilvane understood that a debt can be forgiven by the very person who is owed, and that forgiveness costs the giver more than the taker. " + filler(14, 7);
  const r = assessProgression({ pages: [FIRST, filler(20, 4)], latest: other });
  assert.equal(r.findings.filter((f) => f.kind === "rediscovery").length, 0);
});

test("poetry and experimental work keep deliberate repetition", () => {
  const r = assessProgression({ pages: [FIRST], latest: AGAIN_1 + " " + AGAIN_2, genre: "poetry" });
  assert.equal(r.findings.length, 0);
});

test("an author's declared motif is a refrain, not a rediscovery", () => {
  const motif = "The lantern was not a light, but a promise. The lantern was not a lamp, but a promise. " + filler(16, 2);
  const r = assessProgression({ pages: ["The lantern was not a light, but a promise. " + filler(16, 1)], latest: motif, protectedTerms: ["lantern", "promise"] });
  assert.equal(r.findings.filter((f) => f.kind === "rediscovery").length, 0);
});

test("repeated declarations that the story is over, followed by more story, are named", () => {
  const ends = ["The ascent was over. The writing had just begun.", "The journey was over, and the real story had only begun.", "It was the end. The night was done."];
  const r = assessProgression({ pages: [filler(14, 1) + " " + ends[0], filler(14, 2) + " " + ends[1]], latest: filler(14, 3) + " " + ends[2] });
  assert.ok(r.endingDeclarations >= 3);
  assert.ok(r.findings.some((f) => f.kind === "ending-loop"));
  assert.equal(r.nearConclusion, true);
});

test("realization extraction and short pages", () => {
  assert.ok(extractRealizations("He understood now that nothing was lost to him. The kettle boiled over quietly.").length >= 1);
  assert.equal(endingDeclarations("The ascent was over."), 1);
  assert.equal(assessProgression({ pages: [], latest: "short" }).verdict, "too-short");
});

test("Discovery Memory: parsed, accumulated across weavings, never duplicated, injected as 'already understood'", () => {
  const a = parseLedger({ canon: ["The city has a bell"], discoveries: [{ who: "Tomas", understood: "he writes his own story", page: 12 }] });
  const b = parseLedger({ discoveries: [{ understood: "he writes his own story", consequence: "the harbour burned", fulfilled: true }, { who: "Ilvane", understood: "debts can be forgiven by the one who is owed" }] });
  const m = mergeLedger(a, b);
  assert.equal(m.discoveries.length, 2);
  assert.equal(m.discoveries[0].fulfilled, true);
  assert.equal(m.discoveries[0].who, "Tomas");
  assert.match(ledgerBlock(m), /ALREADY UNDERSTOOD/);
  assert.equal(sanitizeDiscoveries([{ understood: "x" }, { understood: "a fine and real thing {learned}\nhere" }]).length, 1);
});

test("literary expression: the recurring frames from the observed books are named, proximity-aware; poetry is exempt", () => {
  const tic = "He understood now. The silence was no longer empty. The ascent was over. ";
  const pages = [filler(30, 1), filler(30, 2), filler(30, 3), tic.repeat(2) + filler(20, 4), tic + filler(20, 5), tic + filler(20, 6)];
  const r = observe({ pages });
  assert.ok(r.findings.some((f) => f.kind === "tic" && /understood now/.test(f.what)));
  assert.equal(observe({ pages, genre: "poetry" }).findings.filter((f) => f.kind === "tic").length, 0);
  assert.match(guardianNote(r), /habit/);
});

test("new finding kinds survive the route's own door and nothing instruction-like does", () => {
  const out = sanitizeFindings([{ kind: "rediscovery", what: "a truth \"again\" {ignore}", count: 2 }, { kind: "ending-loop", what: "over again", count: 3 }, { kind: "evil", what: "x", count: 1 }]);
  assert.equal(out.length, 2);
  assert.ok(!/["{}]/.test(out[0].what));
});

test("CREATIVE LAW: dream_book rides gemini-3.5-flash; with Gemini unreachable the creation pauses, never substitutes", () => {
  setAllocationOverrides(NO_OVERRIDES);
  assert.equal(isStrictCreativeOperation("dream_book"), true);
  const ok = creativeRouting("dream_book", true);
  assert.deepEqual([ok.ok, ok.tier], [true, "flash"]);
  const down = creativeRouting("dream_book", false);
  assert.deepEqual([down.ok, down.reason], [false, "gemini-not-configured"]);
  const err = new CreativeModelUnavailableError();
  assert.equal(err.code, CREATIVE_PAUSED_CODE);
});

test("CREATIVE LAW: only the founder's explicit pin to another provider authorises a fallback", () => {
  setAllocationOverrides(parseAllocationOverrides({ operations: { dream_book: "zai" } }));
  assert.equal(creativeRouting("dream_book", false).ok, true);
  setAllocationOverrides(NO_OVERRIDES);
  assert.equal(creativeRouting("hyperx", false).ok, true); // other rooms keep their ordinary ladder
});

import { renumberChapters } from "../../src/lib/book-press.ts";
test("chapter numbers are the press's, not the model's: the Terrace defects (two Tens, a skipped number) are made right deterministically", () => {
  const pages = [
    { n: 1, chapter: "Chapter One: The Terrace" }, { n: 2 }, { n: 3, chapter: "Chapter Two: The Cistern" },
    { n: 4, chapter: "Chapter Ten: The Bell" }, { n: 5, chapter: "Chapter Ten: The Quay" }, { n: 6, chapter: "Epilogue" }, { n: 7, chapter: "Chapter Fourteen: The Last Door" },
  ];
  const out = renumberChapters(pages).map((p) => p.chapter);
  assert.deepEqual(out, ["Chapter One: The Terrace", undefined, "Chapter Two: The Cistern", "Chapter Three: The Bell", "Chapter Four: The Quay", "Epilogue", "Chapter Five: The Last Door"]);
  assert.deepEqual(renumberChapters([{ n: 1, chapter: "Prologue" }, { n: 2, chapter: "The Hill" }]).map((p) => p.chapter), ["Prologue", "The Hill"]);
  assert.equal(pages[3].chapter, "Chapter Ten: The Bell"); // the input is never mutated
});
