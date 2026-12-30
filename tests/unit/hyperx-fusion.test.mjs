import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FUSION_LENSES, cleanFusion, fusionLabel, fusionLaw, toggleLens } from "../../src/lib/mirror/hyperx-fusion.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("a fusion is two to four known lenses; anything else is plain HyperX", () => {
  assert.equal(FUSION_LENSES.length, 9);
  for (const bad of [undefined, null, "quantara", {}, [], ["quantara"], ["quantara", "quantara"], ["quantara", "nope"], [1, 2]]) assert.equal(cleanFusion(bad), undefined);
  assert.deepEqual(cleanFusion(["quantara", "x", "genomica"]), ["quantara", "genomica"]);
  assert.equal(cleanFusion(FUSION_LENSES.map((l) => l.id)).length, 4);
});

test("lenses join and let go; a fifth is not taken", () => {
  assert.deepEqual(toggleLens(["a"], "a"), []);
  const four = ["a", "b", "c", "d"];
  assert.equal(toggleLens(four, "e"), four);
  assert.deepEqual(toggleLens(four, "b"), ["a", "c", "d"]);
});

test("the law names each chosen lens and asks for one answer", () => {
  const law = fusionLaw(["neurofutura", "cosmara"]);
  assert.match(law, /Neurofutura \(mind.*× Cosmara \(cosmology/);
  assert.match(law, /ONE single revelation/);
  assert.doesNotMatch(law, /Genomica/);
  assert.equal(fusionLabel(["neurofutura", "cosmara"]), "Neurofutura × Cosmara");
});

test("the hall sends the lenses and the server checks them; both routes read the one table", () => {
  assert.match(read("src/lib/mirror/mini-mirror-store.ts"), /scope === "hyperx" \? cleanFusion\(get\(\)\.fusion\)/);
  assert.match(read("src/app/api/mirror-scope/route.ts"), /scope === "hyperx" && !greeting \? cleanFusion\(body\?\.fusion\)/);
  assert.match(read("src/app/api/transmission/route.ts"), /cleanFusion\(body\?\.fusion\)/);
  assert.doesNotMatch(read("src/app/api/transmission/route.ts"), /FUSION_LENSSES/);
});

test("every new word is spoken in Shqip", () => {
  const sq = read("src/lib/i18n/dicts/sq.ts");
  const words = [...read("src/components/mirror/world/orb/FusionTab.tsx").matchAll(/\bt\("([^"]+)"\)/g)].map((m) => m[1]);
  for (const w of [...words, ...FUSION_LENSES.map((l) => l.hint)]) assert.ok(sq.includes(`  "${w}": `), w);
});
