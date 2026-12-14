import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the hall's voice: veiled by default, the microphone only on the visitor's Bridge tap, released by the Veil", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.doesNotMatch(src, /getUserMedia|autoPlay|\.play\(/);
  assert.match(src, /void voice\.bridge\(\)/);
  const hook = readFileSync("src/components/mirror/world/useChamberVoice.ts", "utf8");
  assert.equal((hook.match(/getUserMedia\(/g) ?? []).length, 1);
  const bridgeFn = hook.slice(hook.indexOf("const bridge = useCallback"), hook.indexOf("const toggleMute"));
  assert.match(bridgeFn, /getUserMedia\(/);
  const veilFn = hook.slice(hook.indexOf("const veil = useCallback"), hook.indexOf("const bridge = useCallback"));
  for (const k of ["getTracks().forEach", "stop()", "abort", "close()"]) assert.ok(veilFn.includes(k) || hook.includes(k), k);
  assert.match(veilFn, /setLine\("veiled"\)/);
  assert.match(hook, /useState<Line>\("veiled"\)/);
});

test("the hall's music never starts by itself: the house player opens from settings and plays only on a touch", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  assert.equal(existsSync("src/components/mirror/world/useHallMusic.ts"), false);
  const chrome = readFileSync("src/components/mirror/landing/CrystalChrome.tsx", "utf8");
  assert.match(chrome, /useHallPlayer\.getState\(\)\.setOpen\(!hallPlayerOpen\)/);
  const am = readFileSync("src/components/mirror/world/orb/AetherMusic.tsx", "utf8");
  assert.match(am, /Nothing plays until you press play/);
  assert.doesNotMatch(am, /autoPlay|HOUSE_PLAYLIST/);
});
