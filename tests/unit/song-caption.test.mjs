import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captionOrders, cleanCaption } from "../../src/lib/server/music/caption.ts";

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
  assert.match(job, /askFrom\(\{ style, lyrics: songWords \|\| null, sung, language, caption,/);
});

test("the card, the caption and the lyrics are waited for together, and the song begins with the ask", () => {
  const job = read("src/lib/server/music/job.ts");
  assert.ok(job.indexOf("void wakeMaker()") > 0 && job.indexOf("void wakeMaker()") < job.indexOf("await writeLyrics("));
  assert.ok(job.indexOf("const captioning") < job.indexOf("await writeLyrics("));
  const route = read("src/app/api/music/generate/route.ts");
  assert.ok(route.indexOf("await settleMusicJob(view.id, userId)") > route.indexOf("await createMusicJob("));
  assert.match(captionOrders({ style: "x", intention: "", sung: false, take: 0, total: 1 }).system, /Keep the sound clean/);
});
