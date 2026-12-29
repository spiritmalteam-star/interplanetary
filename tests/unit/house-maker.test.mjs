import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { MAKER_AWAKE_S, MAKER_CARDS, MAKER_LINE, mayBegin, askFrom, captionFrom, languageInStyle, looksAlbanian, makerSings, secondsFrom, singingLanguage, singingName } from "../../src/lib/server/music/house-maker-core.ts";
import { houseMakerOn, houseSong } from "../../src/lib/server/music/house-maker.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
/* the real directions, from the real interpreter (its one aliased import pointed at the file) */
const copy = join(mkdtempSync(join(tmpdir(), "brief-")), "interpreter.ts");
writeFileSync(copy, read("src/lib/server/music/interpreter.ts").replace(/"@\/lib\/([^"]+)"/g, (_, p) => JSON.stringify(new URL(`../../src/lib/${p}.ts`, import.meta.url).href)));
const { buildJobBrief } = await import(pathToFileURL(copy).href);
const brief = (over) => buildJobBrief({ mode: "aether", intention: "my mother's garden in spring", studio: { genres: ["pop"], moods: ["hopeful"], instruments: "piano", vocalMode: "Female", lyricsMode: "generate" }, instrumental: false, language: "en", count: 1, ...over });

test("the caption is short, keeps the sound and drops the letter to Lyria", () => {
  for (const b of [brief({}), brief({ instrumental: true }), brief({ studio: { promptOnly: true, lyricsMode: "none", vocalMode: "instrumental" }, instrumental: true, intention: "dark 90s trip hop, dusty drums" })]) {
    const c = captionFrom(b.style, "a brighter turn");
    assert.ok(c.length <= 500, String(c.length));
    assert.doesNotMatch(c, /pristine|hiss|PROMPT ONLY|Do not add|never sing|spiritual|follow it strictly|unmistakably|One continuous/);
    assert.match(c, /a brighter turn\. Opens on a distinctive, playful hook\. Clean polished studio mix\.$/);
  }
  assert.match(captionFrom(brief({ instrumental: true, studio: { promptOnly: true }, intention: "dark 90s trip hop, dusty drums" }).style), /^dark 90s trip hop, dusty drums\. instrumental/);
  /* the visitor's story is not a musical word: the maker reads sound, not meaning */
  assert.doesNotMatch(captionFrom(brief({}).style), /garden|Theme from the visitor/);
  assert.match(captionFrom(brief({}).style), /pop/i);
  assert.ok(captionFrom("word ".repeat(400)).length <= 500);
});

test("every language is sung; only singing without words is beyond the maker", () => {
  const style = brief({}).style;
  const albanian = "Zemra ime këndon për ty\nnuk jam vetëm, unë kthehem në shtëpi";
  assert.equal(makerSings("sq"), false, "the maker was never taught Albanian's name");
  /* but it sings the words anyway, told nothing about the language — it must never walk to Lyria for this */
  assert.equal(askFrom({ style, lyrics: albanian, sung: true, language: "sq" }).language, "unknown");
  assert.equal(askFrom({ style, lyrics: albanian, sung: true, language: "sq" }).lyrics, `[Intro - signature hook]\n\n${albanian}`, "the words themselves are untouched");
  assert.equal(looksAlbanian(albanian), true);
  assert.equal(looksAlbanian("I am coming home to the light I knew, me and you in time"), false);
  assert.equal(askFrom({ style, lyrics: albanian, sung: true, language: "en" }).language, "unknown", "the words win over the chosen name");
  assert.equal(singingName("en", "Morning finds the window"), "en");
  assert.equal(singingName("sq", "x"), "unknown");
  /* singing with nothing to sing is the one thing it cannot do */
  assert.equal(askFrom({ style, lyrics: null, sung: true, language: "en" }), null);
  assert.equal(askFrom({ style, lyrics: "[Verse]\nMorning", sung: true, language: "en" }).language, "en");
  /* the Mirror's own caption is used when it wrote one */
  assert.match(askFrom({ style, lyrics: null, sung: false, language: "en", caption: " warm neo-soul, rhodes, brushed drums " }).caption, /^warm neo-soul, rhodes, brushed drums$/);
  assert.equal(askFrom({ style, lyrics: null, sung: false, language: "sq" }).lyrics, "");
});

test("tempo, key, length and language are read from the direction", () => {
  const a = askFrom({ style: "tempo 92 BPM; key of A minor; length about 3 minutes", lyrics: null, sung: false, language: "en" });
  assert.deepEqual([a.bpm, a.key, a.duration], [92, "A minor", 180]);
  assert.equal(secondsFrom("length 5+ minutes"), 300);
  assert.equal(secondsFrom("no length"), 150);
  /* a whole song needs its room: eight sections are not sung in two minutes */
  const whole = "[Verse 1]\na\n\n[Pre-Chorus]\nb\n\n[Chorus]\nc\n\n[Verse 2]\nd\n\n[Pre-Chorus]\ne\n\n[Chorus]\nf\n\n[Bridge]\ng\n\n[Final Chorus]\nh";
  assert.equal(secondsFrom("no length", whole), 228);
  assert.equal(secondsFrom("length about 2 minutes", whole), 120, "the visitor's own choice still wins");
  assert.equal(askFrom({ style: "x", lyrics: whole, sung: true, language: "en" }).duration, 228);
  assert.equal(askFrom({ style: "x", lyrics: whole, sung: false, language: "en" }).duration, 150, "an instrumental is not held to the words");
  assert.equal(singingLanguage("Spanish", "en"), "es");
  assert.equal(singingLanguage(null, "pt-BR"), "pt");
  assert.equal(languageInStyle("voice: female; vocal language: Albanian; "), "Albanian");
});

test("off without the switch and both keys", () => {
  const names = ["MODAL_SONGS", "MODAL_TOKEN_ID", "MODAL_TOKEN_SECRET"];
  const before = names.map((n) => process.env[n]);
  try {
    for (const n of names) delete process.env[n];
    process.env.MODAL_TOKEN_ID = "ak-test";
    process.env.MODAL_TOKEN_SECRET = "as-test";
    assert.equal(houseMakerOn(), false);
    process.env.MODAL_SONGS = "on";
    assert.equal(houseMakerOn(), true);
    delete process.env.MODAL_TOKEN_SECRET;
    assert.equal(houseMakerOn(), false);
  } finally {
    names.forEach((n, i) => (before[i] === undefined ? delete process.env[n] : (process.env[n] = before[i])));
  }
});

test("the song comes home; a failure is named; a slow song is stopped so it is not paid for", async () => {
  const ask = { caption: "calm", lyrics: "", language: "unknown", duration: 60, bpm: null, key: "" };
  let stopped = 0;
  const line = (wait) => ({ start: async (a) => (assert.deepEqual(a, ask), { wait, stop: async () => void stopped++ }) });
  assert.equal((await houseSong(ask, line(async () => new Uint8Array(20_000)))).length, 20_000);
  await assert.rejects(houseSong(ask, line(async () => new Uint8Array(5))), /song maker: .*empty/);
  await assert.rejects(houseSong(ask, line(async () => { throw new Error("no card"); })), /song maker: .*no card/);
  await assert.rejects(houseSong(ask, { start: async () => { throw new Error("not deployed"); } }), /song maker: .*not deployed/);
  assert.equal(stopped, 0);
  await assert.rejects(houseSong(ask, line((ms) => new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))), 80), /longer than usual/);
  assert.equal(stopped, 1);
});

test("a song of our own maker never changes Google's signal, and the maker has no public address", () => {
  const job = read("src/lib/server/music/job.ts");
  assert.match(job, /if \(askedLyria\) void import\("@\/lib\/server\/house-signals"\)\.then\(\(h\) => h\.noteAnswered/);
  assert.match(job, /if \(askedLyria\) await import\("@\/lib\/server\/house-signals"\)\.then\(\(h\) => h\.noteRefusal/);
  assert.doesNotMatch(read("services/songs/app.py"), /asgi_app|fastapi_endpoint|web_endpoint|web_server/);
  assert.match(read("services/songs/app.py"), /def make[\s\S]*?hush\(\)\n\s+song = clean/); // no visitor's words in Modal's log
  assert.match(read("src/app/privacy/page.tsx"), /Modal — to run our own song maker/);
});

test("many songs wait in line instead of failing, and the site and the maker count alike", () => {
  assert.equal(mayBegin(6, 0, true), MAKER_LINE);
  assert.equal(mayBegin(6, MAKER_LINE, true), 0);
  assert.equal(mayBegin(6, MAKER_LINE + 3, true), 0);
  assert.equal(mayBegin(1, 1, true), 1);
  assert.equal(mayBegin(6, 9, false), 2, "Lyria keeps its two at a time");
  const app = read("services/songs/app.py");
  assert.match(app, new RegExp(`max_containers=${MAKER_CARDS},`));
  assert.match(app, new RegExp(`SONGS_AWAKE"\\) or ${MAKER_AWAKE_S}\\)`));
});

test("the maker is asked for the clean schedule and never rolls the same dice twice", () => {
  const app = read("services/songs/app.py");
  assert.match(app, /^SHIFT = 3\.0$/m);
  assert.match(app, /shift=SHIFT,/);
  assert.match(app, /path = finish\(/, "the static is lowered on every song");
  assert.match(app, /secrets\.randbelow/);
  assert.match(app, /use_random_seed=False, seeds=seed/);
});
