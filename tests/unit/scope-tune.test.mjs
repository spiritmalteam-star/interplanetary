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
  aetherCount,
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
  assert.deepEqual(aetherStudio(cleanAether({ genre: "earth" })).genres, ["shamanic", "ambient"]);
  assert.equal(cleanAether({ genre: "albanian" }).genre, "relaxing", "the folk categories are gone");
  assert.match(tuneBrief("aether", { count: "6" }), /a set of 6 different songs/);
});

test("the price shown is the price charged: the scope route weighs the Book with the same formula", () => {
  const route = readFileSync("src/app/api/mirror-scope/route.ts", "utf8");
  assert.match(route, /bookStepCredits\(cleanBook\(body\.tune\)\) - SCOPE_BASE_CREDITS/);
  assert.match(route, /ctx\.chargeExtra\(extra/);
  const costs = readFileSync("src/lib/server/costs.ts", "utf8");
  assert.match(costs, /mirror_scope: cost\("mirror_scope", 5\)/, "the base the formula assumes");
});

test("one player for the house: the chat player is the Aether's only; leaving it stops its songs", () => {
  const room = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(room, /const musical = scope === "aether";/);
  assert.match(room, /if \(!musical && from !== "house" && from !== "hall"\) useMusicPlayer\.getState\(\)\.stop\(\)/, "only music started from the house player outlives the Aether");
  const player = readFileSync("src/lib/orb/music-player-store.ts", "utf8");
  assert.equal((player.match(/new Audio\(/g) ?? []).length, 1, "a single audio element");
  assert.match(player, /a\.pause\(\);\s*a\.src = brought \?\? track\.url/, "a new song stops the one before");
});

test("the Aether composes one song or a set of 3 or 6; every engine genre it names exists", () => {
  assert.equal(aetherCount(cleanAether({ count: "6" })), 6);
  assert.equal(aetherCount(cleanAether({ count: "3" })), 3);
  assert.equal(aetherCount(cleanAether({ count: "12" })), 1, "never more than the panel offers");
  const genres = readFileSync("src/lib/data/music-genres.ts", "utf8");
  const known = new Set([...genres.matchAll(/\{ id: "([a-z0-9-]+)", name:/g)].map((m) => m[1]));
  const tune = readFileSync("src/lib/orb/scope-tune.ts", "utf8");
  for (const m of tune.matchAll(/genres: \[([^\]]*)\]/g))
    for (const g of m[1].matchAll(/"([a-z0-9-]+)"/g)) assert.ok(known.has(g[1]), `engine genre ${g[1]} exists`);
  const interp = readFileSync("src/lib/server/music/interpreter.ts", "utf8");
  assert.match(interp, /make it a completely different song/, "a set is one vibe in different songs");
});

test("a set plays as it arrives: the first song starts, later ones join the queue, the end waits for the next", () => {
  const player = readFileSync("src/lib/orb/music-player-store.ts", "utf8");
  assert.match(player, /arrive: \(tracks, autoplay\)/);
  assert.match(player, /waiting: !!current\?\.setId/);
  assert.match(player, /if \(sameSet && waiting\)/);
  const songs = readFileSync("src/lib/orb/aether-songs-store.ts", "utf8");
  assert.match(songs, /useMusicPlayer\.getState\(\)\.arrive\(landed, autoplay\)/);
  assert.match(songs, /follow\(localId, data\.job\.id, true\)/);
});
