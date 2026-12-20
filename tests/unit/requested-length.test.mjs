import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requestedLength, tokensForLength, lengthReminder } from "../../src/lib/mirror/requested-length.ts";

test("an asked length is read from the visitor's own words", () => {
  assert.equal(requestedLength("write me an 800 word speech about courage").words, 800);
  assert.equal(requestedLength("an 800-word speech for my sister's wedding").words, 800);
  assert.equal(requestedLength("më shkruaj një fjalim 1000 fjalë").words, 1000);
  assert.equal(requestedLength("give me 1,500 words on the soul").words, 1500);
  assert.equal(requestedLength("write two... no, 2 pages about dreams").words, 900);
  assert.equal(requestedLength("a 5 minute speech for graduation").words, 700);
  assert.equal(requestedLength("un discurso de 600 palabras").words, 600);
  assert.equal(requestedLength("20000 words please").words, 4000, "capped");
});

test("no length is invented where none was asked", () => {
  for (const s of ["what is time?", "tell me about 3 planets", "wait 5 minutes then remind me", "I am 30 years old", "explain the 1000 year cycle"]) {
    assert.equal(requestedLength(s), null, s);
  }
});

test("the room and the reminder follow the asked length", () => {
  const l = requestedLength("an 800 word speech");
  assert.ok(tokensForLength(l, 1400) >= 2000);
  assert.equal(tokensForLength(requestedLength("100 words"), 3600), 3600, "never less than the house room");
  assert.match(lengthReminder(l), /about 800 words, between 736 and 864/);
  assert.ok(tokensForLength(requestedLength("4000 words"), 1400) <= 8192);
});

test("both routes carry the asked length to the model and give it room; Akashic speaks as an old man", () => {
  const scope = readFileSync(new URL("../../src/app/api/mirror-scope/route.ts", import.meta.url), "utf8");
  assert.match(scope, /const length = requestedLength\(message\);/);
  assert.match(scope, /const max_tokens = length \? tokensForLength\(length, baseTokens\) : baseTokens;/);
  const tx = readFileSync(new URL("../../src/app/api/transmission/route.ts", import.meta.url), "utf8");
  assert.match(tx, /const asksLength = body\?\.live === true \? null : requestedLength\(query\);/);
  assert.match(tx, /lengthReminder\(asksLength\)/);
  assert.match(tx, /THAT LENGTH IS LAW/);
  const ve = readFileSync(new URL("../../src/lib/server/voice-engines.ts", import.meta.url), "utf8");
  assert.match(ve, /AKASHIC_TTS_VOICE = process\.env\.AKASHIC_VOICE \|\| "Algenib"/);
  const mm = readFileSync(new URL("../../src/lib/mirror/mini-mirrors.ts", import.meta.url), "utf8");
  assert.match(mm, /key: "akashic"[\s\S]{0,900}voice: "Algenib"/);
});
