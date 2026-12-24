import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../../src/lib/book-craft.ts";
import { mergeLedger, parseLedger } from "../../src/lib/book-ledger.ts";
import { readObject } from "../../src/lib/book-rescue.ts";
import { nextStride } from "../../src/lib/server/studio/mini-book.ts";

const PATH = Array.from({ length: 8 }, (_, i) => `${i + 1}: someone does thing ${i + 1}`);

test("a path is one line a page, or it is no path", () => {
  assert.equal(C.parsePath(PATH, 8)[0], "someone does thing 1");
  assert.equal(C.parsePath(PATH.slice(1), 8), undefined);
  assert.equal(C.parsePath("no"), undefined);
  assert.ok(C.carriesPath(8) && C.carriesPath(14) && !C.carriesPath(120));
});

test("the path keeps the trouble open until the last two pages", () => {
  const p = C.parsePath(PATH);
  const mid = C.pathBlock(p, { page: 5, span: 2 });
  assert.match(mid, /done  p\.4/); assert.match(mid, /NOW   p\.5/); assert.match(mid, /later p\.7/);
  assert.match(mid, /at its very worst/);
  assert.doesNotMatch(C.pathBlock(p, { page: 3, span: 2 }), /very worst/);
  assert.match(C.pathBlock(p, { page: 7, span: 2 }), /may be settled/);
  assert.equal(C.pathBlock(undefined, { page: 3, span: 2 }), "");
});

test("the path is laid once, and looks never change", () => {
  const a = parseLedger({ path: PATH, looks: ["whistle — tarnished tin, thumb-long"] });
  const m = mergeLedger(a, parseLedger({ path: PATH.map((x) => x + " else"), looks: ["the whistle — brass", "coin — brass"] }));
  assert.equal(m.path[0], "someone does thing 1");
  assert.deepEqual(m.looks, ["whistle — tarnished tin, thumb-long", "coin — brass"]);
});

test("a tin whistle that turned brass is seen; two buttons and golden light are not", () => {
  assert.equal(C.changedStuff(["He took the tin whistle."], ["She dropped the brass whistle."]).length, 1);
  assert.deepEqual(C.changedStuff(["the tin whistle, a golden light, an oak door"], ["the tin whistle, silver light, a wooden door"]), []);
  assert.deepEqual(C.changedStuff(["a brass button and a silver button"], ["a tin button"]), []);
});

test("the second telling must be whole and no worse", () => {
  const w = (n) => "word ".repeat(n);
  assert.ok(C.betterTelling({ pages: [w(100), w(100)], slips: 1 }, { pages: [w(90), w(90)], slips: 0 }));
  assert.ok(!C.betterTelling({ pages: [w(100), w(100)], slips: 0 }, { pages: [w(180)], slips: 0 }));
  assert.ok(!C.betterTelling({ pages: [w(100), w(100)], slips: 0 }, { pages: [w(40), w(40)], slips: 0 }));
  assert.ok(!C.betterTelling({ pages: [w(100)], slips: 0 }, { pages: [w(100)], slips: 1 }));
});

test("the dream is asked for the right number of pages, and read", () => {
  const ask = C.dreamAsk({ total: 8, brief: "a silly kitten", language: "Shqip" });
  assert.match(ask, /exactly 8 lines/); assert.match(ask, /Page 6: the worst moment/); assert.match(ask, /in Shqip/);
  assert.equal(readObject('here: {"path":["a","b",],"heart":{}} thanks').path.length, 2);
  assert.equal(readObject("nothing"), null);
});

test("the Studio writes two pages at a time and tells the loom the length", () => {
  assert.equal(nextStride({ pages: [1, 2], totalPages: 14, ended: false }).span, 2);
  const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  assert.match(src("src/app/api/studio/mcp/route.ts"), /phase: "open", span: 2, totalPages,/);
  assert.match(src("src/app/api/dream-book/route.ts"), /secondLookAsk\(\{/);
});

test("a book is whole only when its last page is there", () => {
  const five = [1, 2, 3, 4, 5];
  assert.deepEqual(nextStride({ pages: five, totalPages: 6, ended: true }), { phase: "close", pageNumber: 6, span: 1 });
  assert.deepEqual(nextStride({ pages: five, totalPages: 8, ended: false }), { phase: "next", pageNumber: 6, span: 1 });
  assert.equal(nextStride({ pages: [...five, 6], totalPages: 6, ended: true }), null);
});
