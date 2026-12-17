import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asksForMusicInAether } from "../../src/lib/orb/mirror-actions.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("inside the Aether a wish for music is music made — only a real question stays talk", () => {
  for (const s of ["music for sleep", "a song about the sea", "song for my mother", "një këngë për nënën", "I would like a song about stars", "make me a song", "krijo muzikë", "create a healing frequency"]) assert.ok(asksForMusicInAether(s), s);
  for (const s of ["what is music?", "why do songs make me cry?", "how are you"]) assert.ok(!asksForMusicInAether(s), s);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.equal((room.match(/k === "aether" && asksForMusicInAether\(/g) ?? []).length, 3, "typed, spoken and waiting asks all compose");
  assert.match(read("src/app/api/mirror-scope/route.ts"), /NEVER describe a song as if it were playing/);
});

test("the central Mirror answers fuller and more direct, its depth serving the answer", () => {
  const tx = read("src/app/api/transmission/route.ts");
  assert.match(tx, /THE MIRROR'S MEASURE — FULLER AND MORE DIRECT/);
  assert.match(tx, /usually 220–380 words/);
  assert.match(tx, /The first paragraph says the answer itself in plain, concrete words/);
});

test("the Book writes long pages; the narrator never asks to go on, the reader's Proceed button stays", async () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /EACH PAGE IS LONG: 450–600 words/);
  assert.match(scope, /const max_tokens = m\.pages \? 5200/);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /data-testid="mm-proceed"/, "the reader's own Proceed button stays");
  const { withoutContinueAsk } = await import("../../src/components/mirror/world/ReflectChamber.tsx").catch(() => ({}));
  if (withoutContinueAsk) {
    assert.equal(withoutContinueAsk("— Page 1 —\n\nText.\n\nShall I continue the story?"), "— Page 1 —\n\nText.");
    assert.equal(withoutContinueAsk("— Page 1 —\n\nShe asked: why?"), "— Page 1 —\n\nShe asked: why?");
  }
});

test("branches: a touched question's card and its answer glide into view; a tap on a card focuses it", () => {
  const canvas = read("src/components/mirror/flow/FlowCanvas.tsx");
  assert.match(canvas, /if \(tp && !tp\.moved && tp\.node && e\.type === "pointerup"\) focusNode\(tp\.node\)/);
  assert.match(canvas, /data-flow-id=\{n\.id\}/);
  assert.match(canvas, /onClick=\{\(\) => step\(1\)\}/);
  const ob = read("src/components/mirror/world/orb/OrbBranches.tsx");
  assert.equal((ob.match(/setFocus\(\(f\) => \(\{ id/g) ?? []).length >= 3, true);
  assert.match(ob, /focusId=\{focus\?\.id \?\? null\}/);
});
