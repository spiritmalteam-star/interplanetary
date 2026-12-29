import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { voiceAsk } from "../../src/lib/server/house-voice-core.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("when Google rests the orb opens the house line quietly, and only when the house has its own voice", () => {
  const door = read("src/app/api/mirror-live/token/route.ts");
  assert.match(door, /const houseLine = houseOn\("MODAL_VOICE"\);/);
  assert.match(door, /if \(houseLine\) after\(.*spokenIn: "en"/, "the voice wakes before the first answer needs it");
  assert.equal((door.match(/return resting\(\);/g) ?? []).length, 2, "Google spent, and the day's budget spent");
  const live = read("src/components/mirror/world/useMirrorLive.ts");
  const quiet = live.indexOf('if (j.houseLine) throw new Error("");');
  assert.ok(quiet > 0 && quiet < live.indexOf("lockedRef.current = true;", quiet), "not locked, so the caller continues");
  assert.match(live, /err\.message === "" \? null/, "an empty reason shows no message");
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /if \(!ok && !isGuest\(\) && !live\.wasLocked\(\)\) void voice\.bridge\(\);/);
});

test("a reply too short to tell its language is read in the call's own", () => {
  assert.equal(voiceAsk("Si je?", 1), null);
  assert.equal(voiceAsk("Si je?", 1, "mirror", undefined, "sq").voice, "edon");
  assert.equal(voiceAsk("Hello, I am here.", 1, "mirror", undefined, "en").language, "en");
  assert.equal(voiceAsk("Light moves through silence and becomes music.", 1, "mirror", undefined, "sq").language, "en", "clear words win");
  assert.equal(voiceAsk("Hallo", 1, "mirror", undefined, "de"), null, "a language without a house voice");
  assert.equal(voiceAsk("…", 1, "mirror", undefined, "en"), null);
  assert.match(read("src/components/mirror/world/useChamberVoice.ts"), /lang: langRef\.current \}\)/);
});

test("Albanian asks Google first, and the house reads it when Google could not", () => {
  assert.match(read("src/lib/server/house-voice.ts"), /ask\.language === "sq" && process\.env\.GEMINI_API_KEY && !more\.googleFailed/);
  const tts = read("src/app/api/tts/route.ts");
  assert.ok(tts.indexOf("googleFailed: true") > tts.indexOf("await speakWithGoogle(spoken, speed, body?.persona"));
});
