import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { googleTtsPart } from "../../src/lib/tts-prompt.ts";
import { buildWav, googleSound, readWav } from "../../src/lib/server/wav.ts";

const WORDS = "Chapter One. The river remembered.";
const engines = readFileSync(new URL("../../src/lib/server/voice-engines.ts", import.meta.url), "utf8");

test("the narrator is given the book's words and nothing else to say", () => {
  const p = googleTtsPart("gemini-3.8-flash-tts", "gentle, kind and warm", WORDS);
  assert.equal(p.text, WORDS, "not one word of direction stands among the words");
  assert.deepEqual(p.speechMetadata, { style: "gentle, kind and warm" }, "the tone travels in its own field");
  assert.deepEqual(googleTtsPart("gemini-2.5-flash-preview-tts", "gentle", WORDS), { text: WORDS }, "an older voice gets the words alone");
  assert.equal(googleTtsPart("gemini-3.8-flash-tts", "calm", "a <sigh> b |yes| c").text, "a sigh b yes c", "no hidden command reaches the voice");
  assert.match(engines, /parts: \[googleTtsPart\(model, /);
  assert.doesNotMatch(engines, /DIRECTOR|TRANSCRIPT|"(Speak|Read) (in|as) /, "no spoken-style direction is left in the engines");
});

test("only the voice is heard: a whole WAV with notes after the sound is never played as noise", () => {
  const meta = { audioFormat: 1, numChannels: 1, sampleRate: 24000, bitsPerSample: 16 };
  const pcm = Buffer.alloc(4800);
  for (let i = 0; i < 2400; i++) pcm.writeInt16LE(Math.round(8000 * Math.sin(i / 9)), i * 2);
  const notes = Buffer.from("x".repeat(8192), "ascii");
  const head = Buffer.alloc(8);
  head.write("LIST", 0, "ascii");
  head.writeUInt32LE(notes.length, 4);
  const whole = Buffer.concat([buildWav(meta, pcm), head, notes]);
  const out = readWav(googleSound(whole));
  assert.ok(out.pcm.equals(pcm), "the header and the notes are gone, every sample of the voice stays");
  assert.equal(out.meta.sampleRate, 24000);
  assert.ok(readWav(googleSound(pcm)).pcm.equals(pcm), "bare PCM from the older voices still speaks");
  assert.equal(googleSound(Buffer.alloc(0)), null);
  assert.match(engines, /googleSound\(Buffer\.from\(b64, "base64"\)\)/);
});
