import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* THE HALL SPEAKS EVERY CHOSEN TONGUE — every word the central Mirror's screen shows (the chamber, the orb, its cables and branches,
   the Book's menu, the settings tray) must exist in every language of the picker. A missing word would fall back to English. */
const FILES = [
  "src/components/mirror/world/ReflectChamber.tsx",
  "src/components/mirror/world/OrbScopes.tsx",
  "src/components/mirror/world/orb/OrbCables.tsx",
  "src/components/mirror/world/orb/OrbBranches.tsx",
  "src/components/mirror/world/orb/TurnActions.tsx",
  "src/components/mirror/world/orb/BookMenu.tsx",
  "src/components/mirror/landing/CrystalChrome.tsx",
  "src/components/mirror/world/orb/ScopeTuner.tsx",
  "src/components/mirror/world/orb/AetherMusic.tsx",
  "src/components/mirror/world/orb/HallHistory.tsx",
  "src/components/mirror/ProfilePage.tsx",
  "src/components/mirror/purse/PurseShop.tsx",
  "src/components/mirror/world/orb/BookLamp.tsx",
  "src/components/mirror/world/orb/Illustrations.tsx",
];
const PICKER = ["sq", "ar", "zh", "de", "nl", "fr", "hi", "pt", "ru", "es"];

function keysOf(src) {
  const out = new Set();
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) out.add(JSON.parse(`"${m[1]}"`));
  return out;
}

test("every word of the Mirror's hall exists in every picker language", () => {
  const keys = new Set();
  for (const f of FILES) for (const k of keysOf(readFileSync(f, "utf8"))) if (k.trim()) keys.add(k);
  const mm = readFileSync("src/lib/mirror/mini-mirrors.ts", "utf8");
  for (const m of mm.matchAll(/\n    (?:name|line): "((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));
  for (const m of mm.matchAll(/starters: \[(.*?)\]/gs)) for (const q of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${q[1]}"`));
  /* the scopes' own panels: every choice's label, the months and the songs' plain reasons */
  const tune = readFileSync("src/lib/orb/scope-tune.ts", "utf8");
  for (const m of tune.matchAll(/label: "((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));
  const songs = readFileSync("src/lib/orb/aether-songs-store.ts", "utf8");
  for (const m of songs.matchAll(/error: "((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));
  for (const k of ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "BCE", "CE", "The book's wand", "The time machine", "The sound panel"]) keys.add(k);
  /* the evolving suggestions of every stage of the walk */
  const evo = readFileSync("src/lib/orb/evolution-core.ts", "utf8");
  const pool = evo.slice(evo.indexOf("STAGE_QUESTIONS"), evo.indexOf("};", evo.indexOf("STAGE_QUESTIONS")));
  for (const m of pool.matchAll(/^    "((?:[^"\\]|\\.)*)",$/gm)) keys.add(JSON.parse(`"${m[1]}"`));
  for (const code of PICKER) {
    const dict = readFileSync(`src/lib/i18n/dicts/${code}.ts`, "utf8");
    const have = new Set([...dict.matchAll(/^  ("(?:[^"\\]|\\.)*"):/gm)].map((m) => JSON.parse(m[1])));
    const missing = [...keys].filter((k) => !have.has(k));
    assert.deepEqual(missing, [], `${code} is missing ${missing.length} words`);
  }
});
