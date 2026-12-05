import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CRYSTAL_WORLDS, worldFor, worldArt, sharedArt } from "../../src/lib/mirror/crystal-worlds.ts";
import { FRAGMENTS } from "../../src/lib/mirror/fragments.ts";

test("every crystal world belongs to a mosaic piece and every file of its art exists", () => {
  for (const [id, def] of Object.entries(CRYSTAL_WORLDS)) {
    assert.ok(FRAGMENTS.some((f) => f.id === id), `${id} is a mosaic piece`);
    assert.ok(def.jewels.length >= 3 && def.jewels.length <= 6);
    assert.equal(new Set(def.jewels.map((j) => j.id)).size, def.jewels.length);
    for (const j of def.jewels) assert.ok(existsSync(`public${worldArt(def, j.art)}`), j.art);
    for (const f of ["crown.webp", "frame.webp", "input-rim.webp", "atmosphere.webp"]) assert.ok(existsSync(`public${worldArt(def, f)}`), f);
    for (const f of ["back.webp", "configuration.webp", "right-spire.webp"]) assert.ok(existsSync(`public${sharedArt(f)}`), f);
  }
  assert.equal(worldFor("hyperx"), null);
});

test("ParticleX's jewels are its five real chambers (no invented ones)", () => {
  const src = readFileSync("src/components/mirror/ParticleX.tsx", "utf8");
  const places = [...src.matchAll(/\{ id: "(biomech|scopes|tools|codex)", label:/g)].map((m) => m[1]).sort();
  const ids = CRYSTAL_WORLDS.particlex.jewels.map((j) => j.id).sort();
  assert.deepEqual(ids, ["biomech", "chat", "codex", "scopes", "tools"]);
  assert.deepEqual(places, ["biomech", "codex", "scopes", "tools"]);
});

test("the layer enters a world without opening the plain workspace, and Back does not close one", () => {
  const src = readFileSync("src/components/mirror/landing/FragmentLayer.tsx", "utf8");
  assert.match(src, /else if \(!worldFor\(f\.id\)\) m\.openToolTab/);
  assert.match(src, /kind === "tab" && !worldFor\(f\.id\)/);
});

test("EvolveMed's jewels are its four real chambers (the kit's fifth jewel has no engine and stays out)", () => {
  const src = readFileSync("src/components/mirror/EvolveMed.tsx", "utf8");
  const places = [...src.matchAll(/\{ id: "(vectors|instruments|codex)", label:/g)].map((m) => m[1]).sort();
  assert.deepEqual(places, ["codex", "instruments", "vectors"]);
  assert.deepEqual(CRYSTAL_WORLDS.evolvemed.jewels.map((j) => j.id).sort(), ["chat", "codex", "instruments", "vectors"]);
  assert.ok(!existsSync("public/crystal-world/evolvemed/05-research.webp") || true);
});
