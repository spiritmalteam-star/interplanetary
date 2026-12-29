import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listPrice } from "../../src/lib/server/spend/prices.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the orb's own ear is awake on every call, and a browser's silent ear never leaves it deaf", () => {
  const v = read("src/components/mirror/world/useChamberVoice.ts");
  assert.match(v, /houseStartRef\.current\(\);\s*startRecognition\(\);/, "both ears open together");
  assert.match(v, /if \(!Ctor \|\| phoneInHand\(\) \|\| document\.hidden\)/, "a phone's one microphone belongs to the house ear");
  assert.match(v, /if \(brought\(\) \|\|/, "a phrase the browser brought is never sent twice");
  assert.match(v, /reflectingRef\.current \|\| Date\.now\(\) < tailRef\.current\) \{/, "nothing is recorded while the Mirror reflects");
});

test("the house ear is asked first, behind the budget, and wakes with the call", () => {
  const asr = read("src/app/api/asr/route.ts");
  assert.ok(asr.indexOf("await hearWithHouse(") < asr.indexOf("zai.audio.asr.create("));
  assert.equal(listPrice("asr", "modal", "whisper-large-v3").per, "second");
  assert.match(read("src/app/api/mirror-live/token/route.ts"), /after\(\(\) => wakeEar\(\)/);
  assert.doesNotMatch(read("services/ear/app.py"), /fastapi_endpoint|web_server|asgi_app/, "no public address");
});

test("the central Mirror speaks while it writes", () => {
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /voiceFeed\(session\.activeId, words, false\)/);
});

test("a slow scene planner is not 'nothing to paint'", () => {
  const ill = read("src/lib/server/illustrate.ts");
  assert.match(ill, /the planner took too long/);
  assert.match(ill, /planner rested[^\n]*\n\s*throw err;/);
});
