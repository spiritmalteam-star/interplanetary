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

test("suggestion-banks still hands out the same families (every old import keeps working)", () => {
  const src = read("src/lib/data/suggestion-banks.ts");
  assert.match(src, /from "\.\/tree-families"/);
  assert.match(src, /export \{ TREE_FAMILIES, familyAccent \}/);
  assert.doesNotMatch(src, /export const TREE_FAMILIES/);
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

test("the archive door keeps the exact, derived-from-data totals", () => {
  const src = read("src/lib/data/archive.ts");
  assert.match(src, /civilizations: civilizationTotal/);
  assert.match(src, /interdim: interdimTotal/);
  assert.match(src, /innerearth: innerEarthTotal/);
  // never typed in by hand
  assert.doesNotMatch(src, /:\s*870\b|:\s*202\b|:\s*59\b/);
});

test("the chamber mounts every lazy room on its door's first opening, not at the frame's first breath", () => {
  const src = read("src/components/mirror/AppShell.tsx");
  const rooms = [
    "ProfilePage", "AccountModal", "WelcomeTourLazy", "AboutRoomLazy", "ToolWorkspace", "ScopesWorkplace",
    "FederationModal", "AstralJobsModal", "DossierModal", "SettingsModal", "TechnologyModal", "SpeciesModal",
  ];
  for (const r of rooms) {
    const gated = new RegExp(`<OnFirstOpening when=\\{\\w+\\}>\\s*<${r}\\b`).test(src);
    assert.ok(gated, `${r} must stand inside <OnFirstOpening>`);
  }
  // the rooms that must stay mounted (they listen for events that arrive before any door opens)
  assert.match(src, /<BranchHub \/>/);
  assert.match(src, /<UrlRoomsLazy \/>/);
  assert.match(src, /<DownloadWorksTray \/>/);
});
