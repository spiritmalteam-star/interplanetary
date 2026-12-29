import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exchangeWeight, questionsFor, stageOf, STAGES, STAGE_QUESTIONS } from "../../src/lib/orb/evolution-core.ts";

test("the walk grows with length and depth of meetings, through five stages", () => {
  assert.equal(stageOf(0), "seed");
  assert.equal(stageOf(12), "sprout");
  assert.equal(stageOf(45), "bloom");
  assert.equal(stageOf(130), "radiance");
  assert.equal(stageOf(9999), "unity");
  assert.ok(exchangeWeight(400, 1200, true) > exchangeWeight(10, 50, false), "longer, deeper, focused meetings weigh more");
  assert.ok(exchangeWeight(100000, 100000, true) <= 5, "no single exchange can jump the walk");
});

test("the suggestions change with every window and stay within the visitor's stage and its neighbours", () => {
  const a = questionsFor("bloom", 1, 8);
  const b = questionsFor("bloom", 2, 8);
  assert.notDeepEqual(a, b, "a new window brings a new set");
  assert.equal(new Set(a).size, a.length, "no repeats in one set");
  const allowed = new Set([...STAGE_QUESTIONS.sprout, ...STAGE_QUESTIONS.bloom, ...STAGE_QUESTIONS.radiance]);
  for (const q of a) assert.ok(allowed.has(q), q);
  for (const s of STAGES) assert.ok(questionsFor(s, 3, 6).length >= 5, s);
});

test("PRIVACY: the evolution lives only on the device — no network, no words, no email, never in the Mirror's instructions", () => {
  const evo = readFileSync("src/lib/orb/evolution.ts", "utf8") + readFileSync("src/lib/orb/evolution-core.ts", "utf8");
  assert.doesNotMatch(evo, /fetch\(|XMLHttpRequest|sendBeacon|navigator\.sendBeacon/);
  assert.match(evo, /passageKey\(email/, "the passage is a one-way fingerprint");
  assert.doesNotMatch(evo, /setItem\([^)]*email/);
  const room = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(room, /useEvolution\.getState\(\)\.record\(qLen, last\.text\.length, scope\)/, "only lengths and the Mirror's name are counted");
  for (const f of ["src/app/api/transmission/route.ts", "src/app/api/mirror-scope/route.ts", "src/app/api/orb/cables/route.ts"])
    assert.doesNotMatch(readFileSync(f, "utf8"), /orb\/evolution|useEvolution|stageOf\(/, f);
  const store = readFileSync("src/lib/mirror-store.ts", "utf8");
  assert.doesNotMatch(store, /depth: get\(\)\.sendDepth\(\)/, "the walk's depth no longer rides with any ask");
});

test("a touched suggestion asks at once (and waits only while the Mirror is still answering)", () => {
  const room = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(room, /const askFromCable = askNow;/);
  const askNow = room.slice(room.indexOf("const askNow = useCallback"), room.indexOf("const askFromCable = askNow;"));
  assert.doesNotMatch(askNow, /setDraft/, "the writing stone is not used as a waiting room");
  assert.match(askNow, /waitingAsk\.current = text/);
});

test("the Orb turns only sideways on a swipe, and rests before the next turn", () => {
  const orb = readFileSync("src/components/mirror/world/OrbScopes.tsx", "utf8");
  assert.match(orb, /dispatchEvent\(new CustomEvent\(ORB_SPIN_EVENT/);
  assert.match(orb, /if \(restUntil && Date\.now\(\) < restUntil\) return;/);
  const sphere = readFileSync("src/components/mirror/world/LivingMirrorSphere.tsx", "utf8");
  assert.match(sphere, /gTurn = rot\([^)]*uSpin\);/);
  assert.match(sphere, /q\.xz = gTurn \* q\.xz;/, "the spin turns around the vertical axis (x–z plane)");
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.doesNotMatch(css, /orb-turn-left|orb-turn-right/, "the old wheel spin is gone");
});
