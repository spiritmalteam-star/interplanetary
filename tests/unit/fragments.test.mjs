import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import {
  FRAGMENTS, FRAGMENT_CANVAS, localClipPath, zoomFactor, centerPct, parseFragmentsFlag, fragmentDress,
} from "../../src/lib/mirror/fragments.ts";

const SCOPES = ["omni", "mirror", "interplanetary", "quantum", "healing", "artx", "hyperx"];
const TABS = ["interplanetary","akashic","invent","dreambook","lightcodes","video","register","mirroros","library","quantum","healx","artx","scopes","spatial"];

test("fourteen fragments, unique ids and positions 1..14", () => {
  assert.equal(FRAGMENTS.length, 14);
  assert.equal(new Set(FRAGMENTS.map((f) => f.id)).size, 14);
  assert.deepEqual(FRAGMENTS.map((f) => f.position).sort((a, b) => a - b), Array.from({ length: 14 }, (_, i) => i + 1));
});
test("every entrance points at a real scope or workspace tab", () => {
  for (const f of FRAGMENTS) {
    const ok = f.entrance.kind === "scope" ? SCOPES.includes(f.entrance.key) : TABS.includes(f.entrance.key);
    assert.ok(ok, `${f.id} -> ${f.entrance.key}`);
  }
});
test("every artwork file exists and geometry sits inside the canvas", () => {
  const files = new Set(readdirSync("public/mirror-fragments/v1"));
  for (const f of FRAGMENTS) {
    assert.ok(files.has(f.file), f.file);
    assert.ok(f.bounds.x >= 0 && f.bounds.y >= 0);
    assert.ok(f.bounds.x + f.bounds.width <= FRAGMENT_CANVAS.width + 1, f.id);
    assert.ok(f.bounds.y + f.bounds.height <= FRAGMENT_CANVAS.height + 1, f.id);
    assert.ok(f.polygon.length >= 3);
    assert.match(f.accent, /^#[0-9a-f]{6}$/);
    assert.match(localClipPath(f), /^polygon\(/);
    const z = zoomFactor(f); assert.ok(z >= 1.6 && z <= 7);
    const c = centerPct(f); assert.ok(c.x > 0 && c.x < 100 && c.y > 0 && c.y < 100);
    assert.equal(fragmentDress(f)["--scope-a"], f.accent);
  }
});
test("the flag: on by default; ?fragments=0 rests it and is remembered; =1 restores", () => {
  assert.equal(parseFragmentsFlag("", null), true);
  assert.equal(parseFragmentsFlag("?x=1", "junk"), true);
  assert.equal(parseFragmentsFlag("?fragments=0", null), false);
  assert.equal(parseFragmentsFlag("?fragments=1", "0"), true);
  assert.equal(parseFragmentsFlag("", "0"), false);
  assert.equal(parseFragmentsFlag("", "1"), true);
});

import { noteFor, readSoundPref } from "../../src/lib/mirror/glass-audio.ts";
test("glass voice: notes wrap on the ladder, sound defaults on and obeys the switch", () => {
  assert.equal(noteFor(0), noteFor(8));
  assert.ok(noteFor(-1) > 0);
  for (let i = 0; i < 14; i++) assert.ok(noteFor(i) > 400 && noteFor(i) < 1500);
  assert.equal(readSoundPref(null), true);
  assert.equal(readSoundPref("on"), true);
  assert.equal(readSoundPref("off"), false);
});

import { PROFILE_SHARD, profileClipPath, profileShardSrc } from "../../src/lib/mirror/fragments.ts";
test("the profile shard: artwork exists, sits in the top-left corner inside the canvas, never replaces a piece", () => {
  const files = new Set(readdirSync("public/mirror-fragments/v1"));
  assert.ok(files.has(PROFILE_SHARD.file) && files.has(PROFILE_SHARD.file240));
  const b = PROFILE_SHARD.bounds;
  assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= FRAGMENT_CANVAS.width && b.y + b.height <= FRAGMENT_CANVAS.height);
  assert.ok(b.x + b.width < 215, "stays left of the Interplanetary piece");
  assert.ok(b.y + b.height < 160, "stays in the corner");
  assert.ok(PROFILE_SHARD.polygon.length >= 3 && PROFILE_SHARD.polygon.every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100));
  assert.match(profileClipPath(), /^polygon\(/);
  assert.match(profileShardSrc(true), /profile-240\.webp$/);
  assert.equal(FRAGMENTS.length, 14);
  assert.ok(!FRAGMENTS.some((f) => f.id === "profile"), "the shard is not a fragment");
});
