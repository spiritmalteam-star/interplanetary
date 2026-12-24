import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { STUDIO_BOOK_KIND, measureWish, nextStride, pagesForMinutes, readingPieces, scenePrompt, spokenPage, PAGE_WORDS, READER_WPM } from "../../src/lib/server/studio/mini-book.ts";
import { pcmToMp3 } from "../../src/lib/server/studio/mp3.ts";

const src = (p) => fs.readFileSync(p, "utf8");

test("a mini-book is measured for the ear: 15–20 minutes, never a hundred pages", () => {
  for (const m of [15, 17, 20]) {
    const pages = pagesForMinutes(m);
    assert.equal(pages % 2, 0);
    const minutes = (pages * PAGE_WORDS) / READER_WPM;
    assert.ok(Math.abs(minutes - m) <= 1.3, `${m} min → ${pages} pages (${minutes.toFixed(1)} min)`);
  }
  assert.equal(pagesForMinutes(undefined), pagesForMinutes(17));
  assert.equal(pagesForMinutes(999), pagesForMinutes(20));
  assert.match(measureWish(14, "a kitten"), /^a kitten This is a short book.*exactly 14 pages/);
});

test("the strides land exactly on the plan and close once", () => {
  for (const total of [6, 8, 10, 14, 16, 18]) {
    const book = { pages: [{ n: 1 }, { n: 2 }], totalPages: total, ended: false };
    let closes = 0;
    for (let i = 0; i < 20; i++) {
      const s = nextStride(book);
      if (!s) break;
      assert.equal(s.pageNumber, book.pages.length + 1);
      for (let k = 0; k < s.span; k++) book.pages.push({ n: s.pageNumber + k });
      if (s.phase === "close") (closes++, (book.ended = true));
    }
    assert.equal(book.pages.length, total);
    assert.equal(closes, 1);
  }
});

test("the narrator hears every word once, in pieces the voice can carry", () => {
  const page = { n: 1, chapter: "Chapter One: The Kitten", paragraphs: ["He said “Mip.” Then he ran!", "A long line " + "of words and more words. ".repeat(60)] };
  const all = spokenPage(page);
  assert.ok(all.startsWith("Chapter One: The Kitten.\n\n"));
  const pieces = readingPieces(all);
  assert.ok(pieces.length > 1 && pieces.every((p) => p.length <= 900 && p.length > 0));
  assert.equal(pieces.join(" ").replace(/\s+/g, " "), all.replace(/\s+/g, " ").trim());
  const wall = "x".repeat(2100);
  assert.equal(readingPieces(wall).join(""), wall);
});

test("the MP3 is real sound and small", () => {
  const rate = 24000;
  const pcm = Buffer.alloc(rate * 2 * 2);
  for (let i = 0; i < rate * 2; i++) pcm.writeInt16LE(Math.round(9000 * Math.sin((2 * Math.PI * 220 * i) / rate)), i * 2);
  const mp3 = pcmToMp3(pcm, rate, 1);
  assert.equal(mp3[0], 0xff);
  assert.ok((mp3[1] & 0xe0) === 0xe0, "an MPEG frame sync");
  assert.ok(mp3.length > 5000 && mp3.length < pcm.length / 3);
});

test("the pictures: the cast rides along, no text, photographic by default", () => {
  const p = scenePrompt({ scene: "a kitten on a roof", cast: ["Quasi — a small grey kitten"], vertical: true });
  assert.match(p, /vertical/);
  assert.match(p, /cinematic photograph/);
  assert.match(p, /Quasi — a small grey kitten/);
  assert.match(p, /No text anywhere/);
});

test("the Studio's books stay invisible and founders-only", () => {
  assert.equal(STUDIO_BOOK_KIND, "studio-book");
  assert.match(src("src/app/api/processes/route.ts"), /kind: \{ not: STUDIO_BOOK_KIND \}/);
  const loom = src("src/app/api/dream-book/route.ts");
  assert.match(loom, /if \(!offShelf\) await archiveLibraryKind/);
  assert.match(loom, /offShelf \? null : await saveLibrary/);
  const mcp = src("src/app/api/studio/mcp/route.ts");
  assert.match(mcp, /findFirst\(\{ where: \{ id, userId: user\.id, kind: STUDIO_BOOK_KIND \}/, "a book is read only by its own person");
  assert.match(mcp, /voice: isVoiceId\(a\.voice\) \? a\.voice : "reader", chosen: true, engine: "google"/, "the Book's own narrator");
  const paint = src("src/app/api/studio/paint/route.ts");
  assert.match(paint, /me\.via !== "google"/);
  assert.match(paint, /if \(!studioRole\(row\)\) return closed;/);
  assert.match(paint, /if \(!studioEnabled\(\)\) return closed;/);
});
