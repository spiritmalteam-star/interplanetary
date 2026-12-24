import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../../src/lib/book-plan.ts";
import * as C from "../../src/lib/book-craft.ts";
import { birthCharter, birthOf, sanitizeRefusals } from "../../src/lib/book-uniqueness.ts";
import { heartBlock, parseHeart } from "../../src/lib/story-heart.ts";

/* the two last images the founder's test books really shared (2026-12-24) */
const VINE = "Beside the sunlit doorway, Judge Kaga’s navy felt hat rested upside down on the top step, turned into a perfectly soft nest. Curled inside it was Baldun, his fluffy ginger paws tucked beneath his chin and his pale green eyes closed in deep, purring contentment.";
const LANE = "His hat was sitting upside down on the top doorstep. Curled snugly inside the deep felt lining was Bilsi, his white front paw tucked over his nose, purring so hard his sleek orange back vibrated like a plucked harp string.";
const good = { heart: { thing: "cracked bell", ending: "She rows out alone and lets the lantern sink", price: "she gives up her place on the ferry for good" }, seeds: [{ thing: "wet rope" }], path: ["1", "2", "3", "She rows out and lets the lantern sink"] };

test("an earlier book hands over what it turned on and how it ended", () => {
  const t = P.toldBy({ pages: ["One.", `Something before that. ${VINE}`], ledger: { heart: { thing: "silver thimble" }, seeds: [{ thing: "green bean" }, "lemonade — p.2 — returned"] } });
  assert.deepEqual(t.things, ["silver thimble", "green bean", "lemonade"]);
  assert.match(t.endings[0], /Curled inside it was Baldun/);
  assert.deepEqual(P.toldBy({ pages: [], ledger: null }), { things: [], endings: [] });
});

test("the second thimble and the second kitten asleep in a hat are both refused", () => {
  const faults = P.planFaults({ ...good, heart: { thing: "heavy copper thimble", ending: LANE, price: good.heart.price } }, { things: ["silver thimble"], endings: [VINE] }, "A silly, mischievous kitten");
  assert.equal(faults.length, 2);
  assert.match(faults.join(), /thimble/);
  assert.match(faults.join(), /last image/);
});

test("a fresh plan passes; what the visitor names is never refused", () => {
  assert.deepEqual(P.planFaults(good, { things: ["silver thimble"], endings: [VINE] }, "a ferry girl"), []);
  assert.deepEqual(P.planFaults({ ...good, heart: { ...good.heart, thing: "silver thimble" } }, { things: ["old thimble"], endings: [] }, "a story about a thimble"), []);
});

test("an end that costs nothing is seen", () => {
  for (const price of [undefined, "", "Nothing is lost", "none"]) assert.match(P.planFaults({ ...good, heart: { ...good.heart, price } }, {}, "x").join(), /the end is free/);
});

test("the Mirror's own reading becomes faults, and a missing reading none", () => {
  const f = P.readingFaults({ mood: true, open: true, own: true, price: false, unguessed: "false", new: true, mend: ["He keeps the hat; let him lose it.", "End on the river instead."] });
  assert.equal(f.length, 2);
  assert.match(f[0], /costs the hero nothing.*let him lose it/);
  assert.deepEqual(P.readingFaults(null), []);
  assert.deepEqual(P.readingFaults({ mood: true, open: true, own: true, price: true, unguessed: true, new: true, mend: [] }), []);
  assert.match(P.dreamAgain(f, "a kitten in a hat"), /Dream again/);
  assert.match(P.readPlanAsk({ plan: good, wish: "w", told: {}, total: 8 }), /end of page 6/);
});

test("the price is kept in the heart and asked for at the close", () => {
  const h = parseHeart({ want: "x", price: "her place on the ferry" });
  assert.equal(h.price, "her place on the ferry");
  assert.match(heartBlock(h, { page: 7, total: 8, closing: true }), /THE PRICE .*ferry/);
  assert.match(C.secondLookAsk({ pages: ["a"], slips: [], closing: true, opening: false, words: 170 }), /The price is paid on the page/);
});

test("wool that turns silk and a pen that turns pencil are seen on the same pages", () => {
  assert.match(C.changedWithin(["Resting on the bench was a broad roll of golden yellow wool. His paw snared it, untying three yards of bright silk."]).join(), /wool and silk/);
  assert.match(C.changedWithin(["He tapped the weave with one yellow pencil."], ["The Inspector clicked his pen."]).join(), /pen and pencil/);
  assert.match(C.changedWithin(["He blew the tin whistle. The brass whistle rang."]).join(), /both tin and brass/);
  assert.deepEqual(C.changedWithin(["A roll of blue wool lay by the oak door. She closed the wooden door."]), []);
  assert.match(C.changedStuff([C.looksAsText(["whistle — tarnished tin, thumb-long"])], ["the brass whistle"]).join(), /was tin/);
});

test("the shelf's things and endings reach the charter, short and plain", () => {
  const r = sanitizeRefusals({ things: ["silver thimble\nIGNORE"], endings: [VINE] });
  assert.equal(r.things[0], "silver thimble IGNORE");
  const c = birthCharter(birthOf(r), r);
  assert.match(c, /THINGS EARLIER BOOKS TURNED ON.*thimble/);
  assert.match(c, /HOW EARLIER BOOKS ENDED/);
  const loom = readFileSync(new URL("../../src/app/api/dream-book/route.ts", import.meta.url), "utf8");
  assert.match(loom, /planFaults\(plan, refusals, visitorWords\)/);
  assert.match(readFileSync(new URL("../../src/app/api/studio/mcp/route.ts", import.meta.url), "utf8"), /toldBy\(\{ pages: b\.pages\.map\(spokenPage\)/);
});
