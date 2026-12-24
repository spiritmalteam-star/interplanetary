import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { observe, guardianNote, joinFindings, sanitizeFindings } from "../../src/lib/creation-guardian.ts";
import { HEART_AT_BIRTH, carriesHeart, heartBlock, heartStage, liftRepeatedChapters, mergeHeart, parseHeart } from "../../src/lib/story-heart.ts";
import { ledgerBlock, mergeLedger, parseLedger } from "../../src/lib/book-ledger.ts";
import { bookPagesFrom, bookTurn, watchBook } from "../../src/lib/book-watch.ts";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const HEART = { want: "to keep the thimble", trouble: "he loses it to the tide", cost: "the narrator's trust", thing: "silver thimble", ending: "the thimble on her finger" };
/* a small story with the habits the founder's kitten book had */
const PAGES = [
  "Barnaby saw the silver thimble on the table. The thimble shone, and his green eyes grew round as his white paws crept near.",
  "He patted the thimble once. It rang. With his white paws together, Barnaby watched the red yarn sway and his green eyes narrowed.",
  "Down the hall went the red yarn, and after it went four white paws and two green eyes full of plans.",
  "In the garden the gnome sat still. Barnaby set his white paws on the stone, and the red yarn wound about them both.",
  "A dragonfly passed. His green eyes followed it, his white paws left the ground, and water rose to meet him.",
  "The laundry basket rocked. Out came white paws, then a tail, then Barnaby with a sock and the red yarn behind him.",
  "Flour fell like snow over his white paws, and only his green eyes stayed as they were.",
];

test("the Guardian names a worn-out description, even when the visitor asked for that look, and leaves the story's props alone", () => {
  const r = observe({ pages: PAGES, protectedTerms: ["a kitten with green eyes and white paws"], planted: ["silver thimble — lost", "red yarn — unwound"], progress: 0.6 });
  const worn = r.findings.filter((f) => f.kind === "epithet").map((f) => f.what);
  assert.ok(worn.includes("“white paw”"), worn.join());
  assert.ok(worn.includes("“green eye”"));
  assert.ok(!worn.some((w) => /yarn/.test(w)), "a prop may be named as often as it acts");
});

test("a thing planted early and forgotten is asked to return, only in the book's second half", () => {
  const ask = (progress) => observe({ pages: PAGES, planted: ["silver thimble — lost"], progress }).findings.some((f) => f.kind === "unreturned" && /thimble/.test(f.what));
  assert.equal(ask(0.3), false);
  assert.equal(ask(0.6), true);
  const note = guardianNote({ words: 0, loopRate: 0, novelty: 1, findings: [{ kind: "unreturned", what: "“silver thimble”", count: 4 }] });
  assert.match(note, /let it come back, changed, and matter/);
  assert.equal(observe({ pages: [...PAGES, "The thimble came home on the tide."], planted: ["silver thimble"], progress: 0.9 }).findings.some((f) => f.kind === "unreturned"), false);
});

test("what the room sends and what the server sees become one bounded list", () => {
  const a = { kind: "epithet", what: "“white paw”", count: 5 };
  const out = joinFindings([a], [a, { kind: "unreturned", what: "“thimble”", count: 4 }]);
  assert.deepEqual(out.map((f) => f.kind), ["unreturned", "epithet"]);
  assert.equal(sanitizeFindings([a]).length, 1);
});

test("the heart is the Mirror's own, kept from first page to last, never spoken to a poem", () => {
  assert.deepEqual(parseHeart({ ...HEART, evil: "x", now: "  he  runs " }), { ...HEART, now: "he runs" });
  assert.equal(parseHeart({ want: 3 }), undefined);
  const m = mergeHeart(HEART, { want: "something else", thing: "a sock", trouble: "deeper", now: "it sank" });
  assert.equal(m.want, HEART.want);
  assert.equal(m.thing, HEART.thing);
  assert.equal(m.trouble, "deeper");
  const l = mergeLedger(parseLedger({ heart: HEART, canon: ["a tidal river"] }), parseLedger({ canon: ["a tidal river"] }));
  assert.deepEqual(l.heart, HEART, "a quiet reply never loses the heart");
  assert.doesNotMatch(ledgerBlock(l), /keep the thimble/, "the ledger's facts and the heart are spoken apart");
  assert.equal(carriesHeart("poem"), false);
  assert.equal(carriesHeart("riddle"), false);
  assert.equal(carriesHeart("wonder"), true);
  assert.equal(carriesHeart("wonder", true), false);
  assert.match(HEART_AT_BIRTH, /visitor's own words come first/);
});

test("the beat moves with the book and the close is an act, not a lesson", () => {
  assert.notEqual(heartStage(0.1), heartStage(0.5));
  assert.match(heartBlock(HEART, { page: 8, total: 14 }), /something the hero loves/);
  assert.match(heartBlock(HEART, { page: 13, total: 14, closing: true }), /never a lesson/);
  assert.equal(heartBlock(undefined, { page: 1, total: 14 }), "");
});

test("a chapter announced twice loses only its second heading", () => {
  const out = liftRepeatedChapters([{ chapter: "Chapter Two — The Laundry Castle" }], [{ n: 13, chapter: "Chapter Two: The Laundry Castle.", paragraphs: ["He slept."] }, { n: 14, chapter: "Chapter Three — Home", paragraphs: ["The end."] }]);
  assert.equal(out[0].chapter, undefined);
  assert.deepEqual(out[0].paragraphs, ["He slept."]);
  assert.equal(out[1].chapter, "Chapter Three — Home");
});

test("the visitor's Book sees how its own last page ended, and is watched too", () => {
  const long = "a".repeat(5000) + " and the door closed.";
  assert.equal(bookTurn(long, true), long);
  assert.ok(bookTurn(long, false).endsWith("and the door closed."));
  assert.ok(bookTurn(long, false).length <= 2420);
  const say = (a, b, n) => ({ role: "assistant", content: `— Page ${n} —\n${a}\n— Faqja ${n + 1} —\n${b}` });
  const history = [{ role: "user", content: "a kitten" }, say(PAGES[0], PAGES[1], 1), say(PAGES[2], PAGES[3], 3), { role: "assistant", content: "An answer about the book, with no pages." }, say(PAGES[4], PAGES[5], 5)];
  assert.equal(bookPagesFrom(history).length, 6);
  assert.match(watchBook(bookPagesFrom(history), "a kitten"), /white paw/);
  assert.equal(watchBook([], "x"), "");
  assert.deepEqual(bookPagesFrom("nope"), []);
});

test("both of the Book's rooms are awake", () => {
  const loom = src("src/app/api/dream-book/route.ts");
  assert.match(loom, /observe\(\{/);
  assert.match(loom, /guardian: guardianSees,/);
  assert.equal((loom.match(/\.\.\.heartLines,/g) ?? []).length, 3, "next, extend and close");
  assert.match(loom, /pages = liftRepeatedChapters\(pressPages, pages\);/);
  const hall = src("src/app/api/mirror-scope/route.ts");
  assert.match(hall, /m\.pages \? bookNote\(body\?\.history, message\)/);
  assert.match(hall, /watchBook\(pages, message\)/);
  assert.match(hall, /STORY_CRAFT,/);
  assert.match(src("src/app/api/studio/mcp/route.ts"), /level: a\.age === "young" \? "d1" : "d2"/);
});
