import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");

test("the Book turns its own pages and stays three pages ahead; its auto asks are hidden; it never asks to continue", () => {
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /if \(bookWritten >= 2 && bookWritten < readerPage \+ 3\) void askMini\("book", "Proceed", lang, \{ hidden: true \}\);/);
  assert.match(room, /if \(x\.hidden\) continue;/);
  assert.doesNotMatch(room, /NarratorPlay/);
  assert.match(read("src/lib/mirror/mini-mirror-store.ts"), /\.\.\.\(opts\?\.hidden \? \{ hidden: true \} : \{\}\)/);
  assert.match(read("src/app/api/mirror-scope/route.ts"), /NEVER ask the reader anything/);
  const menu = read("src/components/mirror/world/orb/BookMenu.tsx");
  assert.match(menu, /data-testid="bk-narr-toggle"/);
  assert.match(menu, /data-testid="bk-narr-stop"/);
});

test("spoken requests act: the Aether composes from the voice, other Mirrors receive a spoken direct ask", () => {
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /if \(k === "aether" && asksForMusicInAether\(said, aetherPromptOnly\(\)\)\)/);
  assert.match(room, /window\.setTimeout\(\(\) => actRef\.current\(said\), 350\);/);
});

test("the live transcript is told the house's language", () => {
  const tok = read("src/app/api/mirror-live/token/route.ts");
  assert.match(tok, /languageCodes: hintLanguages\(lang\)/);
  assert.match(tok, /return \[\.\.\.new Set\(\[BCP47\[lang\] \?\? "en-US", "sq-AL", "en-US"\]\)\];/, "the house's language first, then Albanian and English");
  assert.match(tok, /sq: "sq-AL"/);
});
