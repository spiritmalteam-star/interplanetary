import test from "node:test";
import assert from "node:assert/strict";
import { mendQuotes, readObject, rescueReply } from "../../src/lib/book-rescue.ts";
import { namedTruth, parseInner, parseSeeds } from "../../src/lib/book-fold.ts";

const page = (n, t) => `{"n":${n},"paragraphs":["${t}","He said \\"no\\" {softly} [twice]."]}`;
const memory = `"heart":{"want":"to keep it"},"inner":["belief: small is useless","turn: hides"],"seeds":["copper bell — p.1 — waiting — a sound"],"characters":["Arnve — a boy"],"chapters":[{"title":"Chapter One","pages":"1–2"}]`;
const reply = (mem, pages) => `{"title":"The Bell","totalPages":8,"threads":"so far","ledger":{${mem}},"pages":[${pages}]}`;
const TWO = `${page(3, "One.")},${page(4, "Two.")}`;

test("a whole reply reads as it is", () => assert.equal(rescueReply(reply(memory, TWO)).ledger.heart.want, "to keep it"));

test("one stray or missing bracket in the memory no longer costs the pages", () => {
  for (const broken of [`${memory}}`, memory.replace('"to keep it"}', '"to keep it"'), memory.replace('"turn: hides"]', '"turn: hides"'), memory.replace('"characters"', '"returned":<true>,"characters"'), memory.replace("a boy", 'a "brave" boy')]) {
    const r = rescueReply(reply(broken, TWO));
    assert.equal(r.pages.length, 2, broken);
    assert.equal(r.title, "The Bell");
    assert.equal(r.threads, "so far");
    assert.deepEqual(r.pages[1].paragraphs[0], "Two.");
  }
});

test("the memory that still stands is kept", () => {
  const r = rescueReply(reply(memory.replace('"to keep it"}', '"to keep it"'), TWO));
  assert.deepEqual(r.ledger.characters, ["Arnve — a boy"]);
});

test("a reply cut short keeps its whole pages; raw line breaks are read", () => {
  assert.equal(rescueReply(reply(memory, `${page(3, "One.")},{"n":4,"paragraphs":["Tw`).slice(0, -2)).pages.length, 1);
  assert.equal(rescueReply(reply(memory, page(3, "One.\nStill one."))).pages[0].paragraphs[0], "One.\nStill one.");
  assert.equal(rescueReply("I cannot"), null);
  assert.equal(rescueReply(""), null);
});

test("the memory's plain lines are read, and the kept shape still is", () => {
  const s = parseSeeds(["empty chair — p.2 — returned — someone is missed", "copper bell — p.1 — waiting"]);
  assert.deepEqual(s, [{ thing: "empty chair", page: 2, holds: "someone is missed", returned: true }, { thing: "copper bell", page: 1 }]);
  assert.deepEqual(parseSeeds(JSON.parse(JSON.stringify(s))), s);
  const i = parseInner(["belief: small is useless", "need: to be trusted", "turn: hides"]);
  assert.deepEqual(i, { belief: "small is useless", need: "to be trusted", turns: ["hides"] });
  assert.deepEqual(parseInner(i), i);
});

test("the inner thread explained aloud is seen", () => {
  assert.match(namedTruth(["For forty years he had believed that the train came because he counted. Now he saw that the rails did not ask for perfect feet."]), /^Now he saw/);
  assert.equal(namedTruth(["He saw the lanterns come out of the mist. She knew the way home in the dark."]), null);
});

test("people may speak in straight quotes: no page is lost to dialogue", () => {
  const p3 = '{"n":3,"chapter":"Chapter Two — The Order","paragraphs":["He raised his gavel. "Silence in the hall!" he barked, "or I leave."","Nobody moved, not even the "clerk"."]}';
  const p4 = '{"n":4,"paragraphs":[""Stand clear, Your Honor!" shouted Tindve.","He bowed: "Done.""]}';
  for (const r of [rescueReply(reply(memory, `${p3},${p4}`)), rescueReply(reply(`${memory}}`, `${p3},${p4}`))]) {
    assert.equal(r.pages.length, 2);
    assert.equal(r.pages[0].paragraphs[0], 'He raised his gavel. "Silence in the hall!" he barked, "or I leave."');
    assert.equal(r.pages[0].paragraphs.length, 2);
    assert.equal(r.pages[1].paragraphs[0], '"Stand clear, Your Honor!" shouted Tindve.');
    assert.equal(r.pages[1].paragraphs[1], 'He bowed: "Done."');
  }
});

test("a sound text is not touched, and a dream with a spoken word is read", () => {
  const ok = reply(memory, TWO);
  assert.equal(mendQuotes(ok), ok);
  assert.equal(JSON.parse(mendQuotes('{"a":true,"b":[1,2],"c":{"d":"x"},"e":null}')).c.d, "x");
  assert.equal(readObject('{"path":["he says "no" twice","b"]}').path[0], 'he says "no" twice');
});
