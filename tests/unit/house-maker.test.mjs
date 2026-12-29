import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { askFrom, captionFrom, languageInStyle, looksAlbanian, makerSings, secondsFrom, singingLanguage } from "../../src/lib/server/music/house-maker-core.ts";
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
    assert.match(c, /a brighter turn\. Clean polished studio mix\.$/);
  }
  assert.match(captionFrom(brief({ instrumental: true, studio: { promptOnly: true }, intention: "dark 90s trip hop, dusty drums" }).style), /^dark 90s trip hop, dusty drums\. instrumental/);
  assert.match(captionFrom(brief({}).style), /garden/);
  assert.ok(captionFrom("word ".repeat(400)).length <= 500);
});

test("Albanian, unknown words and songs without lyrics stay with Lyria; instrumentals never do", () => {
  const style = brief({}).style;
  assert.equal(makerSings("sq"), false);
  assert.equal(askFrom({ style, lyrics: "Mbi mal", sung: true, language: "sq" }), null);
  assert.equal(askFrom({ style, lyrics: null, sung: true, language: "en" }), null);
  assert.equal(looksAlbanian("Zemra ime këndon për ty\nnuk jam vetëm, unë kthehem në shtëpi"), true);
  assert.equal(looksAlbanian("I am coming home to the light I knew, me and you in time"), false);
  assert.equal(askFrom({ style, lyrics: "Zemra ime këndon për ty\nnuk jam vetëm në botë", sung: true, language: "en" }), null);
  assert.equal(askFrom({ style, lyrics: "[Verse]\nMorning", sung: true, language: "en" }).language, "en");
  assert.equal(askFrom({ style, lyrics: null, sung: false, language: "sq" }).lyrics, "");
});

test("tempo, key, length and language are read from the direction", () => {
  const a = askFrom({ style: "tempo 92 BPM; key of A minor; length about 3 minutes", lyrics: null, sung: false, language: "en" });
  assert.deepEqual([a.bpm, a.key, a.duration], [92, "A minor", 180]);
  assert.equal(secondsFrom("length 5+ minutes"), 300);
  assert.equal(secondsFrom("no length"), 150);
  assert.equal(singingLanguage("Spanish", "en"), "es");
  assert.equal(singingLanguage(null, "pt-BR"), "pt");
  assert.equal(languageInStyle("voice: female; vocal language: Albanian; "), "Albanian");
});

test("off without all three values; on, it sends the keys, waits, and brings the song home", async () => {
  const seen = [];
  let asks = 0;
  let mode = "ok";
  const server = createServer((req, res) => {
    seen.push([req.method, req.url, req.headers["modal-key"], req.headers["modal-secret"]]);
    if (req.method === "POST") return void (mode === "refuse" ? res.writeHead(401).end() : res.end(JSON.stringify({ id: "fc-1" })));
    if (mode === "slow" || ++asks < 3) return void res.writeHead(202).end("{}");
    if (mode === "fail") return void res.writeHead(500).end("{}");
    res.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.alloc(20_000, 1));
  });
  await new Promise((r) => server.listen(0, r));
  const real = globalThis.fetch;
  globalThis.fetch = (u, o) => real(String(u).replace("https://songs.test", `http://127.0.0.1:${server.address().port}`), o);
  try {
    for (const k of ["URL", "KEY", "SECRET"]) delete process.env[`MODAL_SONGS_${k}`];
    assert.equal(houseMakerOn(), false);
    process.env.MODAL_SONGS_URL = "https://songs.test/";
    process.env.MODAL_SONGS_KEY = "wk-test";
    assert.equal(houseMakerOn(), false);
    process.env.MODAL_SONGS_SECRET = "ws-test";
    assert.equal(houseMakerOn(), true);
    const ask = { caption: "calm", lyrics: "", language: "unknown", duration: 60, bpm: null, key: "" };
    assert.equal((await houseSong(ask, 5_000, 5)).length, 20_000);
    assert.deepEqual(seen[0], ["POST", "/songs", "wk-test", "ws-test"]);
    assert.equal(seen[1][1], "/songs/fc-1");
    mode = "fail";
    await assert.rejects(houseSong(ask, 5_000, 5), /song maker: 500/);
    mode = "refuse";
    await assert.rejects(houseSong(ask, 5_000, 5), /song maker: 401/);
    mode = "slow";
    await assert.rejects(houseSong(ask, 60, 5), /longer than usual/);
  } finally {
    globalThis.fetch = real;
    server.close();
    for (const k of ["URL", "KEY", "SECRET"]) delete process.env[`MODAL_SONGS_${k}`];
  }
});

test("a song of our own maker never changes Google's signal, and the door asks for a key", () => {
  const job = read("src/lib/server/music/job.ts");
  assert.match(job, /if \(askedLyria\) void import\("@\/lib\/server\/house-signals"\)\.then\(\(h\) => h\.noteAnswered/);
  assert.match(job, /if \(askedLyria\) await import\("@\/lib\/server\/house-signals"\)\.then\(\(h\) => h\.noteRefusal/);
  assert.match(read("services/songs/app.py"), /asgi_app\(requires_proxy_auth=True\)/);
  assert.match(read("src/app/privacy/page.tsx"), /Modal — to run our own song maker/);
});
