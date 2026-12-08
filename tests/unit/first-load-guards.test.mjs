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

test("the heavy artifact renderer wakes only when a reply carries an artifact", () => {
  // ChatArtifacts (~400 KB: the book-weaving instrument, reader, letters, forge, nexus reveals) must not be a static import of the chamber.
  for (const f of ["src/components/mirror/TransmissionView.tsx", "src/components/mirror/BranchCanopy.tsx"]) {
    const src = read(f);
    assert.equal(/from "\.\/ChatArtifacts"/.test(src), false, `${f} must not statically import ChatArtifacts`);
    assert.match(src, /from "\.\/SideArtifactLazy"/, `${f} uses the lazy artifact door`);
  }
  const door = read("src/components/mirror/SideArtifactLazy.tsx");
  assert.match(door, /const load = \(\) =>\s*import\("\.\/ChatArtifacts"\)/);
  assert.match(door, /lazy\(load\)/);
  assert.match(door, /import type \{ SideArtifact as SideArtifactFull \}/, "the full module is imported as a TYPE only");
  assert.match(door, /data-testid=\{`chat-artifact-\$\{kind\}`\}/, "the placeholder keeps the artifact's own test id");
  // a chunk that cannot arrive (offline, replaced by a deploy) must not take the chat down: a boundary offers a retry
  assert.match(door, /getDerivedStateFromError/, "a failed chunk is caught by a boundary");
  assert.match(door, /data-artifact-failed="true"/, "the failed frame keeps the artifact's test id and says so");
  assert.match(door, /lastRequestFailed/, "a failed request is remembered so the next asker gets a fresh lazy (a rejected lazy stays rejected)");
});

test("the music taxonomy is read only where music is judged or chosen", () => {
  const store = read("src/lib/mirror-store.ts");
  assert.equal(store.includes('from "@/lib/data/music-genres"'), false, "no static import of music-genres in the store");
  assert.match(store, /import\("@\/lib\/data\/music-genres"\)/, "the store loads it on demand, with the analyser");
});

test("the transmission view reads entity theme, not the entity archives", () => {
  for (const f of [
    "src/components/mirror/TransmissionView.tsx", "src/components/mirror/MirrorOSForge.tsx",
    "src/components/mirror/AstralJobsModal.tsx", "src/components/mirror/FederationModal.tsx",
  ]) {
    assert.equal(read(f).includes('from "@/lib/entity-utils"'), false, `${f} must import the light entity-theme`);
  }
  const theme = read("src/lib/entity-theme.ts");
  assert.equal(/entities-civ|entities-interdim/.test(theme), false, "entity-theme never imports the archives");
  const utils = read("src/lib/entity-utils.ts");
  assert.match(utils, /export \{ entityImage, groupImage, sectionImage, SCOPE_META \} from "\.\/entity-theme"/, "old imports keep working");
});

test("rooms that handle a deep-link/auth return at mount stay mounted", () => {
  // AuthModal reads the reset/verify keys from the address at mount; gating it would drop a letter's link.
  const src = read("src/components/mirror/AppShell.tsx");
  assert.match(src, /<AuthModal \/>/);
  assert.equal(/<OnFirstOpening[^>]*>\s*<AuthModal/.test(src), false);
});

test("the tree never imports the workspace shell (it reads the tab marks from lib/mirror/tab-meta)", () => {
  // importing TAB_META from ToolWorkspace dragged the whole shell into the first bundle (found by the lazy-rooms probe)
  const canopy = read("src/components/mirror/BranchCanopy.tsx");
  assert.equal(canopy.includes('living/ToolWorkspace"'), false, "BranchCanopy must not import ToolWorkspace");
  assert.match(canopy, /from "@\/lib\/mirror\/tab-meta"/);
  const shell = read("src/components/mirror/living/ToolWorkspace.tsx");
  assert.match(shell, /export \{ TAB_META \}/, "old imports of TAB_META keep working");
  const meta = read("src/lib/mirror/tab-meta.ts");
  assert.equal(/ToolWorkspace/.test(meta.replace(/\/\*[\s\S]*?\*\//g, "")), false, "tab-meta never imports the shell");
});
