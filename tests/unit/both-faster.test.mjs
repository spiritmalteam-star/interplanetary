import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { firstWord, holdsWord } from "../../src/lib/server/first-word.ts";
import { CROWDED_WAITS_MS } from "../../src/lib/server/model-ladder.ts";
import { nextVoicePiece } from "../../src/lib/mirror/voice-pieces.ts";
import { closedDoor, KNOCK_AGAIN_MS } from "../../src/lib/server/house-signals-core.ts";

const enc = new TextEncoder();
const word = (t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;
/* a voice: `wait` ms of silence, then its words */
const voice = (wait, words, log = [], name = "") => {
  const ctl = { dead: false };
  return new Response(
    new ReadableStream({
      async start(c) {
        c.enqueue(enc.encode(word("")));
        await new Promise((r) => setTimeout(r, wait));
        for (const w of words) {
          if (ctl.dead) return;
          c.enqueue(enc.encode(word(w)));
          await new Promise((r) => setTimeout(r, 5));
        }
        if (!ctl.dead) c.close();
      },
      cancel() { ctl.dead = true; log.push(`stopped ${name}`); },
    })
  );
};
const said = async (res) => [...(await res.text()).matchAll(/"content":"([^"]*)"/g)].map((m) => m[1]).join("");

test("a voice that begins in time answers alone, with nothing lost", async () => {
  const asked = [];
  const got = await firstWord("A", "B", async (n) => (asked.push(n), voice(5, ["one ", "two ", "three"])), 80);
  assert.equal(got.name, "A");
  assert.equal(await said(got.res), "one two three");
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(asked, ["A"]);
});
test("a silent voice does not hold the visitor: the second is asked, and only one is heard", async () => {
  const log = [];
  const t = Date.now();
  const got = await firstWord("A", "B", async (n) => (n === "A" ? voice(400, ["slow"], log, "A") : voice(10, ["quick ", "words"], log, "B")), 40);
  assert.equal(got.name, "B");
  assert.ok(Date.now() - t < 250);
  assert.equal(await said(got.res), "quick words");
  await new Promise((r) => setTimeout(r, 450));
  assert.deepEqual(log, ["stopped A"]);
});
test("a refusal hands over at once; two refusals give the first one's answer back", async () => {
  const t = Date.now();
  const no = (s) => new Response("crowded", { status: s });
  assert.equal((await firstWord("A", "B", async (n) => (n === "A" ? no(429) : voice(1, ["here"])), 5000)).name, "B");
  assert.ok(Date.now() - t < 1000);
  const both = await firstWord("A", "B", async (n) => no(n === "A" ? 429 : 503), 10);
  assert.equal(both.res.status, 429);
  assert.equal(await both.res.text(), "crowded");
  await assert.rejects(firstWord("A", "B", async () => { throw new Error("no line"); }, 10), /no line/);
});
test("a silent voice is asked again when the other one is crowded", async () => {
  const log = [];
  let a = 0;
  const t = Date.now();
  const got = await firstWord("A", "B", async (n) => (log.push(n), n === "B" ? new Response("crowded", { status: 429 }) : a++ ? voice(5, ["fresh"]) : voice(900, ["stuck"], log, "A")), 30);
  assert.equal(got.name, "A");
  assert.equal(await said(got.res), "fresh");
  assert.ok(Date.now() - t < 500);
  assert.deepEqual(log.slice(0, 3), ["A", "B", "A"]);
  const n = log.filter((x) => x.length === 1).length;
  await new Promise((r) => setTimeout(r, 950));
  assert.equal(log.filter((x) => x.length === 1).length, n, "nobody is asked after the answer has begun");
  assert.ok(log.includes("stopped A"));
});
test("the voice that is not heard is hung up on, even before it has answered at all", async () => {
  let hung = false;
  const got = await firstWord("A", "B", (n, stop) => (n === "B" ? Promise.resolve(voice(5, ["here"])) : new Promise((_, no) => stop.addEventListener("abort", () => { hung = true; no(new Error("hung up")); }))), 20);
  assert.equal(got.name, "B");
  assert.equal(await said(got.res), "here");
  assert.equal(hung, true);
});
test("a crowded moment is waited out for about a minute, and pictures never take the first voice", () => {
  const all = CROWDED_WAITS_MS.reduce((x, y) => x + y, 0);
  assert.ok(all >= 60_000 && all <= 90_000, `${all}`);
  const client = readFileSync(new URL("../../src/lib/zai-client.ts", import.meta.url), "utf8");
  assert.match(client, /withRetry\(ask, CROWDED_WAITS_MS\)/);
  assert.match(client, /if \(params\.behind && spare\) return this\.completeOnce\(params, spare\);/);
  assert.match(readFileSync(new URL("../../src/lib/server/illustrate.ts", import.meta.url), "utf8"), /behind: true,\s+signal: enough,/);
});
test("one voice never holds two places: the fresh request replaces the silent one", async () => {
  const held = { A: 0, B: 0 };
  let most = 0, a = 0;
  const got = await firstWord("A", "B", (n, stop) => {
    if (n === "B") return Promise.resolve(new Response("crowded", { status: 429 }));
    if (a++) { most = Math.max(most, held.A + 1); return Promise.resolve(voice(1, ["fresh"])); }
    held.A++;
    return new Promise((_, no) => stop.addEventListener("abort", () => { held.A--; no(new Error("hung up")); }));
  }, 10);
  assert.equal(await said(got.res), "fresh");
  assert.equal(most, 1);
});
test("an empty piece is not a word", () => {
  assert.equal(holdsWord(word("")), false);
  assert.equal(holdsWord(word("Hi")), true);
  assert.equal(holdsWord('data: {"choices":[{"delta":{"reasoning_content":"hm"}}]}'), false);
});

/* the words arrive a few letters at a time, as they do live */
const pieces = (whole, step = 7) => {
  const out = [];
  let taken = 0;
  for (let n = step; ; n += step) {
    const done = n >= whole.length;
    const text = whole.slice(0, n);
    for (let p = nextVoicePiece(text, taken, done); p; p = nextVoicePiece(text, taken, done)) { out.push({ at: text.length, piece: p.piece }); taken = p.upTo; }
    if (done) return out;
  }
};
test("the voice begins with the first sentence of a one-paragraph answer, and reads every word once", () => {
  const a = "You are not lost, you are between two shores. The quiet you feel is the water making room for you. Take one small step today, such as writing a single line about what you want to keep. Dr. Lena would call it 3.5 minutes of courage. Then rest, and let the rest of the day carry you where it will.";
  const p = pieces(a);
  assert.equal(p[0].piece, "You are not lost, you are between two shores.");
  assert.ok(p[0].at < 60, "made while the rest is still being written");
  assert.equal(p.map((x) => x.piece).join(" "), a);
  assert.ok(p.length <= 4, `${p.length} pieces`);
  assert.ok(p.every((x) => /[.!?]$/.test(x.piece) && !/Dr\.$/.test(x.piece)));
});
test("a long answer, a long opening, a list and Japanese are all read whole", () => {
  const norm = (s) => s.replace(/\s+/g, "");
  for (const t of [
    "The field opens slowly and then all at once. ".repeat(60).trim(),
    "When the evening settles over the hills and every lamp is lit, and the river goes on talking to itself about the sea it has never seen, something in you remembers the way home without being told. Follow it.",
    "Here is what I see for you today:\n\n1. Rest before you decide.\n\n2. Speak to one person you trust.\n\n3. Begin.",
    "あなたは迷っていません。静けさは、あなたのための場所を作っています。今日、小さな一歩を踏み出してください。",
    "Hello.",
  ]) assert.equal(norm(pieces(t).map((x) => x.piece).join(" ")), norm(t));
  const long = pieces("The field opens slowly and then all at once. ".repeat(60).trim());
  assert.ok(long.length <= 10, `${long.length} voice calls`);
});
test("a closed door is knocked on once in ten minutes", () => {
  const now = Date.now();
  assert.equal(closedDoor({ kind: "spent", at: now - 1000 }, now), true);
  assert.equal(closedDoor({ kind: "spent", at: now - KNOCK_AGAIN_MS - 1 }, now), false);
  assert.equal(closedDoor({ kind: "busy", at: now }, now), false);
  assert.equal(closedDoor(null, now), false);
});
test("a short piece of voice costs its share", () => {
  const r = readFileSync(new URL("../../src/app/api/tts/route.ts", import.meta.url), "utf8");
  assert.match(r, /body\?\.piece === true && text\.length < FULL_PIECE/);
  assert.ok(r.indexOf("FULL_PIECE) {") > r.indexOf("Nothing was given to narrate"));
});
