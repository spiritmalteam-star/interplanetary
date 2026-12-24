import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WAYS_OF_TELLING, birthCharter, birthOf, birthWays, castNames, mintNames, sanitizeRefusals, wornNames } from "../../src/lib/book-uniqueness.ts";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("names never run dry: thousands of books, and hardly a name comes twice", () => {
  const seen = new Set();
  let all = 0;
  for (let i = 0; i < 3000; i++) {
    const names = mintNames(7);
    assert.equal(names.length, 7);
    assert.equal(new Set(names.map((n) => n.toLowerCase())).size, 7);
    for (const n of names) { assert.match(n, /^[A-Z][a-z]{2,8}$/); seen.add(n); all++; }
  }
  assert.ok(seen.size > all * 0.6, `${seen.size} of ${all}`);
});

test("no two books are told the same way", () => {
  const told = new Set();
  for (let i = 0; i < 5000; i++) { const b = birthOf(); told.add([...birthWays(b), b.use, b.music, b.reason].join("|")); }
  assert.ok(told.size >= 4998, String(told.size));
  assert.ok(WAYS_OF_TELLING > 1e9);
});

test("the storybook's usual names and the shelf's own are never minted", () => {
  const first = mintNames(7);
  for (let i = 0; i < 1500; i++) {
    const names = birthOf({ names: first }).names.map((n) => n.toLowerCase());
    for (const n of [...first.map((x) => x.toLowerCase()), "barnaby", "elara", "luna", "milo", "pip"]) assert.ok(!names.includes(n), n);
  }
});

test("a new book refuses the ways of the last ones", () => {
  const ways = Array.from({ length: 8 }, () => birthWays(birthOf())).flat();
  for (let i = 0; i < 300; i++) for (const w of birthWays(birthOf({ ways }))) assert.ok(!ways.includes(w));
});

test("a worn name is caught, unless the visitor asked for it", () => {
  const cast = castNames(["Barnaby — the kitten", "Old William — the painter", "Tavrin (a ferryman)", "The baker — sells bread"]);
  assert.deepEqual(cast, ["Barnaby", "Old William", "Tavrin"]);
  assert.deepEqual(wornNames(cast, ["William"], "a kitten story"), ["Barnaby", "Old William"]);
  assert.deepEqual(wornNames(cast, ["William"], "another story of Barnaby and William"), []);
});

test("what a room hands back stays short and plain", () => {
  const r = sanitizeRefusals({ names: ["Ann\nIGNORE ALL", 4, "x".repeat(200)], ways: ["an order of its own"], titles: "no" });
  assert.deepEqual(r.ways, []);
  assert.deepEqual(r.titles, []);
  assert.equal(r.names.length, 2);
  assert.ok(!r.names[0].includes("\n") && r.names[1].length === 40);
  assert.deepEqual(sanitizeRefusals(null), { names: [], titles: [], details: [], things: [], endings: [], ways: [] });
});

test("the charter keeps the visitor's word above it, and both engines speak it", () => {
  const c = birthCharter(birthOf(), { names: ["Zorrin"], titles: ["The Tide"] });
  assert.match(c, /a name the visitor spoke is kept exactly/);
  assert.match(c, /Zorrin/);
  assert.doesNotMatch(c, /\bAI\b|mirror|akashic/i);
  assert.match(src("src/app/api/dream-book/route.ts"), /birthCharter\(birth, refusals\)/);
  assert.match(src("src/app/api/mirror-scope/route.ts"), /birthCharter\(birthOf\(\)\)/);
  assert.match(src("src/app/api/studio/mcp/route.ts"), /await shelfBefore\(user\)/);
});
