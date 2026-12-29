import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("when Google rests the orb opens the house line quietly, and only when the house has its own voice", () => {
  const door = read("src/app/api/mirror-live/token/route.ts");
  assert.match(door, /const houseLine = houseOn\("MODAL_VOICE"\);/);
  assert.match(door, /if \(houseLine\) after\(/, "the voice wakes before the first answer needs it");
  assert.equal((door.match(/return resting\(\);/g) ?? []).length, 2, "Google spent, and the day's budget spent");
  const live = read("src/components/mirror/world/useMirrorLive.ts");
  const quiet = live.indexOf('if (j.houseLine) throw new Error("");');
  assert.ok(quiet > 0 && quiet < live.indexOf("lockedRef.current = true;", quiet), "not locked, so the caller continues");
  assert.match(live, /err\.message === "" \? null/, "an empty reason shows no message");
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /if \(!ok && !isGuest\(\) && !live\.wasLocked\(\)\) void voice\.bridge\(\);/);
});
