import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BOOK_DEFAULT,
  bookStepCredits,
  bookTotalCredits,
  cleanAether,
  cleanAkashic,
  cleanBook,
  tuneBrief,
  aetherStudio,
} from "../../src/lib/orb/scope-tune.ts";

test("the Book's price grows with depth, age, richer forms and length — and never falls below the floor", () => {
  const light = bookStepCredits({ ...BOOK_DEFAULT, depth: "d1", age: "3-5", form: "fable" });
  const deep = bookStepCredits({ ...BOOK_DEFAULT, depth: "d5", age: "adult", form: "comic" });
  assert.ok(light >= 3, "a floor of three credits");
  assert.ok(deep > light, "deeper, older, richer costs more");
  assert.ok(bookStepCredits({ ...BOOK_DEFAULT, depth: "d4" }) > bookStepCredits({ ...BOOK_DEFAULT, depth: "d2" }));
  assert.ok(bookStepCredits({ ...BOOK_DEFAULT, age: "adult" }) > bookStepCredits({ ...BOOK_DEFAULT, age: "6-8" }));
  assert.equal(bookTotalCredits({ ...BOOK_DEFAULT, pages: "40" }), bookStepCredits(BOOK_DEFAULT) * 20);
  assert.ok(bookTotalCredits({ ...BOOK_DEFAULT, pages: "120" }) > bookTotalCredits({ ...BOOK_DEFAULT, pages: "10" }));
});

test("tuning from the browser is cleaned against the known choices", () => {
  assert.deepEqual(cleanBook({ age: "999", depth: "d9", pages: "5000", form: "<script>" }), BOOK_DEFAULT);
  const ak = cleanAkashic({ epoch: "atlantis", year: "12a34567", era: "BCE", date: "31-12" });
  assert.equal(ak.epoch, "atlantis");
  assert.equal(ak.year, "123456");
  assert.equal(ak.era, "BCE");
  assert.equal(cleanAkashic({ date: "December" }).date, "");
  assert.equal(cleanAether({ lyrics: "yes" }).lyrics, false, "only a true boolean turns lyrics on");
});

test("each scope's brief carries the choices; an untouched time machine adds nothing", () => {
  const book = tuneBrief("book", { ...BOOK_DEFAULT, form: "comic", pages: "40" });
  assert.match(book, /PANELS/);
  assert.match(book, /page 40/);
  assert.equal(tuneBrief("akashic", {}), "");
  assert.match(tuneBrief("akashic", { epoch: "atlantis", year: "9600", era: "BCE" }), /Atlantis.*9600 BCE/);
  assert.match(tuneBrief("aether", { genre: "healing", lyrics: false }), /instrumental/);
  assert.equal(tuneBrief("healx", { anything: 1 }), "");
  assert.equal(aetherStudio(cleanAether({ genre: "albanian" })).genres[0], "albanian-folk");
});

test("the price shown is the price charged: the scope route weighs the Book with the same formula", () => {
  const route = readFileSync("src/app/api/mirror-scope/route.ts", "utf8");
  assert.match(route, /bookStepCredits\(cleanBook\(body\.tune\)\) - SCOPE_BASE_CREDITS/);
  assert.match(route, /ctx\.chargeExtra\(extra/);
  const costs = readFileSync("src/lib/server/costs.ts", "utf8");
  assert.match(costs, /mirror_scope: cost\("mirror_scope", 5\)/, "the base the formula assumes");
});

test("one player for the house: leaving the Aether and HealX stops the music", () => {
  const room = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(room, /const musical = scope === "aether" \|\| scope === "healx"/);
  assert.match(room, /if \(!musical\) useMusicPlayer\.getState\(\)\.stop\(\)/);
  const player = readFileSync("src/lib/orb/music-player-store.ts", "utf8");
  assert.equal((player.match(/new Audio\(/g) ?? []).length, 1, "a single audio element");
  assert.match(player, /a\.pause\(\);\s*a\.src = track\.url/, "a new song stops the one before");
});
