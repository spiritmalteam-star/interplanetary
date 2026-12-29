import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captionOrders, cleanCaption, OPENING_IDEAS, openingIdea, readSheet } from "../../src/lib/server/music/caption.ts";
import { askFrom, withOpening } from "../../src/lib/server/music/house-maker-core.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the caption comes back as one line of musical words", () => {
  assert.equal(cleanCaption('Caption: "warm 90s neo-soul, rhodes, brushed drums"'), "warm 90s neo-soul, rhodes, brushed drums");
  assert.equal(cleanCaption("```\nsynthwave, analog pads\n```"), "synthwave, analog pads");
  assert.equal(cleanCaption("dream pop,\nshoegaze guitars"), "dream pop, shoegaze guitars");
  /* the tempo and the key travel as their own values, never as words */
  assert.doesNotMatch(cleanCaption("indie folk, 92 BPM, key of A minor, close mics"), /BPM|key of|A minor/);
  assert.match(cleanCaption("indie folk, 92 BPM, key of A minor, close mics"), /^indie folk,\s*close mics$/);
  assert.doesNotMatch(cleanCaption("house groove in F major, warm pads"), /F major/);
  assert.ok(cleanCaption("word, ".repeat(200)).length <= 480);
  assert.equal(cleanCaption("  "), "");
});

test("the Mirror is told what a caption is, and what never belongs in one", () => {
  const o = captionOrders({ style: "GENRE — follow it strictly: Pop. mood: hopeful", intention: "my mother's garden", sung: true, take: 0, total: 1 });
  assert.match(o.system, /ONE line of comma-separated musical words/);
  assert.match(o.system, /NEVER write a tempo, a BPM number or a musical key/);
  assert.match(o.system, /Never write what it must avoid/);
  assert.match(o.user, /GENRE — follow it strictly: Pop/);
  assert.match(o.user, /my mother's garden/);
  assert.match(o.user, /The song is sung/);
  assert.match(captionOrders({ style: "x", intention: "", sung: false, take: 1, total: 3 }).user, /song 2 of 3[\s\S]*its own colour/);
  assert.match(captionOrders({ style: "x", intention: "", sung: false, take: 0, total: 1 }).user, /instrumental/);
});

test("no song is turned away at the door for its language", () => {
  const route = read("src/app/api/music/generate/route.ts");
  assert.match(route, /if \(!houseMakerOn\(\) && \(await makersResting\(\)\)\) \{/);
  assert.doesNotMatch(route, /makerSings/);
});

test("the maker is asked for the caption the Mirror wrote, and the song is given its room", () => {
  const job = read("src/lib/server/music/job.ts");
  assert.match(job, /const captioning = ours \? writeCaption\(\{ style, intention: job\.intention \?\? "", sung, take: track\.index, total \}\) : null;/);
  assert.match(job, /askFrom\(\{ style, lyrics: songWords \|\| null, sung, language, caption: sheet\?\.caption, opening: sheet\?\.opening, scenes: sheet\?\.scenes,/);
});

test("the card, the caption and the lyrics are waited for together, and the song begins with the ask", () => {
  const job = read("src/lib/server/music/job.ts");
  assert.ok(job.indexOf("void wakeMaker()") > 0 && job.indexOf("void wakeMaker()") < job.indexOf("await writeLyrics("));
  assert.ok(job.indexOf("const captioning") < job.indexOf("await writeLyrics("));
  const route = read("src/app/api/music/generate/route.ts");
  assert.ok(route.indexOf("await settleMusicJob(view.id, userId)") > route.indexOf("await createMusicJob("));
});

test("the Mirror's sheet is read: a caption, an opening, and an instrumental's scenes", () => {
  const s = readSheet("CAPTION: playful chamber pop, opens on a skipping celesta hook, pizzicato strings, 92 BPM, instrumental\nOPENING: [Intro - celesta hook, skipping]\nSCENES: Main Theme - celesta and strings | [Build - handclaps join] | 3. Drop - full groove | Intro - no | Outro - music box alone");
  assert.doesNotMatch(s.caption, /BPM|OPENING/);
  assert.equal(s.opening, "celesta hook skipping");
  assert.deepEqual(s.scenes, ["[Main Theme - celesta and strings]", "[Build - handclaps join]", "[Drop - full groove]", "[Outro - music box alone]"]);
  /* a caption alone, as before, is still a sheet; an opening without a caption is not */
  assert.equal(readSheet("warm 90s neo-soul, rhodes, brushed drums, round mix").opening, "");
  assert.equal(readSheet("OPENING: kalimba hook"), null);
  assert.equal(readSheet("**CAPTION:** dream pop, shimmering guitars, soft kit, airy lead\n\n**OPENING:** backwards guitar bloom").opening, "backwards guitar bloom");
});

test("no song begins with nothing said about its beginning", () => {
  const style = "GENRE — follow it strictly: Pop.";
  const sung = askFrom({ style, lyrics: "[Verse 1]\nShoes in my hand", sung: true, language: "en", caption: "pop, playful, tight mix", opening: "kalimba hook" });
  assert.match(sung.lyrics, /^\[Intro - kalimba hook\]\n\n\[Verse 1\]/);
  assert.equal(sung.scenes, "");
  assert.match(withOpening("[Verse 1]\nx", ""), /^\[Intro - signature hook\]/, "also when the Mirror rests");
  assert.equal(withOpening("[Intro]\nooh", "kalimba hook"), "[Intro]\nooh", "the visitor's own opening stands");
  const still = askFrom({ style, lyrics: null, sung: false, language: "en" });
  assert.equal(still.lyrics, "");
  assert.match(still.scenes, /^\[Intro - signature hook\][\s\S]*\[Climax\][\s\S]*\[Outro\]$/);
  assert.match(still.caption, /distinctive hook/);
});

test("the visitor's words lead, and the songs of a set do not begin alike", () => {
  const o = captionOrders({ style: "x", intention: "gypsy jazz with a toy piano", sung: false, take: 0, total: 1, idea: "one bold chord" });
  assert.match(o.user, /^THE VISITOR ASKED FOR[^\n]*gypsy jazz with a toy piano/);
  assert.match(o.system, /THE VISITOR'S WORDS COME FIRST/);
  assert.match(o.system, /never with an empty pad or plain slow chords/);
  assert.match(o.system, /If they named an instrument, it IS that one/);
  assert.match(o.system, /at most five instruments/);
  assert.match(o.system, /never add playful, happy, dreamy or any other mood they did not ask for/);
  assert.match(o.user, /one bold chord/);
  assert.equal(new Set([0, 1, 2, 3, 4, 5].map((t) => openingIdea(t, 0.73))).size, 6);
  assert.ok(OPENING_IDEAS.includes(openingIdea(0)));
  assert.doesNotMatch(read("src/lib/server/music/interpreter.ts"), /slow, spacious opening/);
});
