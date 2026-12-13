import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TREE_FAMILIES, familyAccent } from "../../src/lib/data/tree-families.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the tree's families: unique keys, one light each, the lookup falls to the house light", () => {
  const keys = TREE_FAMILIES.map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.length >= 7);
  for (const f of TREE_FAMILIES) assert.match(f.accent, /^#[0-9a-f]{6}$/i);
  assert.equal(familyAccent("quantum"), TREE_FAMILIES.find((f) => f.key === "quantum").accent);
  assert.equal(familyAccent("nonesuch"), null);
  assert.equal(familyAccent(null), null);
});

test("the store's first bundle does not carry the archives or the grove's generators", () => {
  // These rode in the frame's very first bundle only so the store could count/read a few keys.
  // They belong to the rooms that show them (lazy), never to the store.
  const src = read("src/lib/mirror-store.ts");
  for (const heavy of [
    "@/lib/data/civilizations",
    "@/lib/data/interdimensional",
    "@/lib/data/inner-earth",
    "@/lib/data/entities-civ",
    "@/lib/data/entities-interdim",
    "@/lib/data/suggestion-banks",
    "@/lib/data/suggestions-pools",
  ]) {
    assert.equal(src.includes(`from "${heavy}"`), false, `mirror-store must not import ${heavy}`);
  }
  const tm = read("src/lib/tree-mix.ts");
  assert.equal(tm.includes("suggestion-banks"), false, "tree-mix reads the families from tree-families, not the generator");
});

test("the music taxonomy is read only where music is judged or chosen", () => {
  const store = read("src/lib/mirror-store.ts");
  assert.equal(store.includes('from "@/lib/data/music-genres"'), false, "no static import of music-genres in the store");
  assert.match(store, /import\("@\/lib\/data\/music-genres"\)/, "the store loads it on demand, with the analyser");
});
