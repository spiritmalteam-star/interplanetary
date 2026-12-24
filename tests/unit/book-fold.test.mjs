import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../../src/lib/book-fold.ts";
import { mergeLedger, parseLedger } from "../../src/lib/book-ledger.ts";
import { birthCharter, birthOf } from "../../src/lib/book-uniqueness.ts";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const P = [
  "Three nails lay on the bench beside the copper bell. Arnve counted the washers twice before the master came down the stairs.",
  "The master smelled of oil and honey. He put the letter beside the inkwell and said nothing about the empty chair at the table.",
  "Balun chased the lace of the boot across the whole floor. The brass pin rolled off the edge and fell into the furnace pipe.",
  "Arnve pushed his arm into the warm pipe as far as it would go. The clock struck the quarter while his fingers searched.",
  "Something small was wedged behind the pin in the dark. He drew them both out and wiped the soot from his sleeve.",
];

test("the older pages are folded in the book's own sentences; the newest two ride whole", () => {
  const f = F.foldPages(P, { weigh: ["copper bell"] });
  assert.deepEqual(f.map((x) => x.page), [1, 2, 3]);
  assert.ok(f[0].lines.some((l) => l.includes("copper bell")));
  for (const x of f) for (const l of x.lines) assert.ok(P[x.page - 1].includes(l));
  assert.deepEqual(F.foldPages(P.slice(0, 2)), []);
});

test("a long book stays small, and keeps its birth and its newest pages", () => {
  const long = Array.from({ length: 300 }, (_, i) => P[i % 5].replaceAll("Arnve", `Arnve${i}`));
  const f = F.foldPages(long);
  assert.ok(f.reduce((n, x) => n + x.lines.join("").length, 0) <= 3600);
  assert.equal(f[0].page, 1);
  assert.equal(f.at(-1).page, 298);
});

test("it folds any language", () => {
  const sq = ["Këmbana e bakrit varej mbi derën e vjetër të punishtes. Era e lëvizte ngadalë çdo mëngjes.", "Djali numëroi gozhdët dhe priti mjeshtrin në heshtje.", "Macja u hodh mbi tryezën e gjatë prej druri."];
  assert.equal(F.foldPages(sq).length, 1);
  assert.equal(F.unfold("këmbana", sq).page, 1);
});

test("a seed unfolds into the sentence that planted it", () => {
  assert.deepEqual(F.unfold("the empty chair", P), { page: 2, line: "He put the letter beside the inkwell and said nothing about the empty chair at the table." });
  assert.equal(F.unfold("a violin", P), null);
});

test("seeds are never lost, keep their page, and once returned stay returned", () => {
  const a = parseLedger({ seeds: [{ thing: "the empty chair", page: 2, holds: "someone is missed" }, { thing: "copper bell", page: 1 }], inner: { belief: "a boy who loses things is sent away", need: "to be trusted", sign: "the chair", turns: ["hides the loss"] } });
  const b = parseLedger({ seeds: [{ thing: "empty chair", page: 9, returned: true }], inner: { belief: "something else", turns: ["asks for help"] } });
  const m = mergeLedger(mergeLedger(a, b), parseLedger({ seeds: [{ thing: "Empty chair", returned: false }] }));
  assert.equal(m.seeds.length, 2);
  assert.deepEqual(m.seeds[0], { thing: "the empty chair", page: 2, holds: "someone is missed", returned: true });
  assert.equal(m.inner.belief, "a boy who loses things is sent away");
  assert.deepEqual(m.inner.turns, ["hides the loss", "asks for help"]);
  assert.equal(F.mergeSeeds(Array.from({ length: 16 }, (_, i) => ({ thing: `t${String.fromCharCode(97 + i)}x` })), [{ thing: "more" }]).length, 16);
});

test("the close harvests: seeds unfolded, nothing new allowed, the inner thread acts", () => {
  const led = { seeds: [{ thing: "empty chair", page: 2 }, { thing: "copper bell", returned: true }], inner: { belief: "b", need: "n" } };
  const early = F.foldBlock(P.slice(0, 2), led, { page: 3, total: 14 });
  assert.match(early, /plant it on these pages/);
  assert.doesNotMatch(early, /NOTHING ARRIVES/);
  const end = F.foldBlock(P, led, { page: 6, total: 6, closing: true });
  assert.match(end, /planted on p\.2/);
  assert.doesNotMatch(end, /• copper bell/);
  assert.match(end, /NOTHING ARRIVES TO SAVE THE DAY/);
  assert.match(end, /ACTS against the old belief/);
  assert.equal(F.foldBlock([], null, { page: 3, total: 14 }), "");
});

test("a lesson said aloud at the end is seen; an image is not", () => {
  assert.ok(F.spokenLesson("He curled up. 'Even the most impatient spirit finds its place when the hearth and the heart agree to meet.' The boats went by outside."));
  assert.ok(F.spokenLesson("The boy had learned that small things matter more than big ones."));
  assert.equal(F.spokenLesson("Balun curled up into a tight, orange circle right in the middle of the chair that had stayed empty for so long."), null);
  assert.equal(F.spokenLesson("The lesson was ended, though no gong had been struck. He sometimes left the door open for the cat."), null);
});

test("words, articles, marks and dresses", () => {
  assert.deepEqual(F.forbiddenWords(["a city made of mirrors"], "a kitten"), ["mirrors"]);
  assert.deepEqual(F.forbiddenWords(["a city made of mirrors"], "a kitten and a mirror"), []);
  assert.equal(F.mendArticles("a ink-stained hand, a one, a European, a unicorn, a old hat, a user"), "an ink-stained hand, a one, a European, a unicorn, an old hat, a user");
  assert.equal(F.liftMarks("a hollow *thump*. 2 * 3"), "a hollow thump. 2 * 3");
  assert.ok(F.dressesOf(["a ink-stained finger"]).includes("ink-stained"));
  assert.match(birthCharter(birthOf(), { details: ["ink-stained"] }), /ALREADY WORE.*ink-stained/);
});

test("all the Book's rooms are linked", () => {
  const loom = src("src/app/api/dream-book/route.ts");
  assert.match(loom, /foldBlock\(body\.manuscript \?\? \[\], body\.ledger/);
  assert.match(loom, /HEART_AT_BIRTH, FOLD_AT_BIRTH/);
  assert.match(loom, /manuscript: phase === "open" \? undefined : pressPages/);
  assert.match(src("src/app/api/mirror-scope/route.ts"), /foldNote\(pages\)/);
  assert.match(src("src/app/api/studio/mcp/route.ts"), /dressesOf/);
});
