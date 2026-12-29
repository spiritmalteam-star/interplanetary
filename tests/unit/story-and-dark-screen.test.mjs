import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { storyParts } from "../../src/lib/server/story-reading.ts";
import { spokenWords, voiceAsk } from "../../src/lib/server/house-voice-core.ts";
import { echoTailMs, micClosed, micOpened, micWishes } from "../../src/lib/orb/mic-route.ts";
import { loudness, silence } from "../../src/lib/orb/steady-sound.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const STORY = "The old house stood at the end of the lane, and nobody had opened its door for years.\n\n“Who is there?” asked the girl by the gate.\n\nSuddenly the storm burst over the hill, and she ran!\n\n***\n\nThen everything was quiet… She sat alone by the fire.";

test("a story is told: every moment has its own pace, loudness and silence", () => {
  const [open, spoken, storm, hush] = storyParts(STORY, spokenWords);
  assert.ok(hush.pace < open.pace && open.pace < spoken.pace && spoken.pace < storm.pace);
  assert.ok(hush.gain < 1 && storm.gain > 1);
  assert.ok(storm.rest > open.rest, "a break in the story is a longer silence");
  assert.equal(storyParts(STORY, spokenWords).map((p) => p.text).join(" ").replace(/\s+/g, " "), spokenWords(STORY.replace("***", "")), "no word is lost");
  assert.equal(storyParts("Papritur stuhia shpërtheu mbi mal dhe ajo vrapoi.", spokenWords)[0].gain, 1.1, "Albanian too");
  assert.ok(storyParts("word ".repeat(2000), spokenWords).reduce((n, p) => n + p.text.length, 0) <= 2400);
  assert.deepEqual(storyParts("***\n\n—", spokenWords), []);
});

test("the old lady and the old man are old, unlike each other, and only a story is cut in pieces", () => {
  const she = voiceAsk(STORY, 0.95, undefined, "grandmother", undefined, true);
  const he = voiceAsk(STORY, 0.95, undefined, "grandfather", undefined, true);
  assert.ok(she.age > 0 && he.age > 0 && he.deep < 0.9 && she.deep > he.deep && she.voice !== he.voice);
  assert.ok(she.pace < 0.95, "slower than the others");
  assert.equal(she.parts.length, 4);
  assert.equal(voiceAsk(STORY, 0.95, "mirror").parts, undefined);
  assert.match(read("src/lib/orb/book-narrator.ts"), /story: true/);
});

test("the silence is real silence, long enough for the lock screen, and a voice's loudness is read from its sound", () => {
  const b = Buffer.from(silence().split(",")[1], "base64");
  assert.equal(b.readUInt32LE(24), 4000);
  assert.ok((b.length - 44) / 4000 > 5);
  assert.ok(b.subarray(44).every((x) => x === 128));
  const wav = Buffer.alloc(44 + 48_000);
  wav.write("RIFF", 0); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(24_000, 24); wav.writeUInt16LE(16, 34);
  for (let i = 12_000; i < 24_000; i++) wav.writeInt16LE(i % 2 ? 6000 : -6000, 44 + i * 2);
  const l = loudness(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.length));
  assert.equal(l.length, 25);
  assert.equal(l[2], 0);
  assert.ok(l[20] > 0.8);
  assert.equal(loudness(new ArrayBuffer(10)).length, 0);
});

test("the dark screen closes nothing by itself, but a forgotten line does close", () => {
  const v = read("src/components/mirror/world/useChamberVoice.ts");
  assert.doesNotMatch(v, /if \(document\.hidden && activeRef\.current\) veil\(\)/);
  assert.match(v, /pausedRef\.current \? DARK_PAUSED_MS : DARK_QUIET_MS/);
  assert.doesNotMatch(v, /createMediaElementSource/, "the voice does not pass through a mixer the phone may silence");
  assert.match(read("src/lib/orb/book-narrator.ts"), /LISTENING_MS = 60 \* 60_000/);
});

test("the voice may go to a Bluetooth speaker: Android is never put in call mode, iPhone chooses its way again", () => {
  const keep = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const as = (nav) => Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true });
  try {
    as({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/143 Mobile" });
    assert.equal(micWishes().echoCancellation, false);
    assert.ok(echoTailMs() > 0);
    micOpened(); // no session to name: nothing breaks
    const said = [];
    as({ userAgent: "iPhone", audioSession: { set type(t) { said.push(t); } } });
    assert.equal(micWishes().echoCancellation, true);
    micOpened();
    micClosed();
    assert.deepEqual(said, ["play-and-record", "playback", "auto"]);
  } finally {
    if (keep) Object.defineProperty(globalThis, "navigator", keep);
    else delete globalThis.navigator;
  }
  assert.match(read("src/components/mirror/world/useChamberVoice.ts"), /getUserMedia\(\{ audio: micWishes\(\) \}\)/);
});
