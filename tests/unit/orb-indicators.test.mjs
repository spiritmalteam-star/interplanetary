/* the founder's 2026-12-13 list: the hall's tray, the cables, the orb's light and hold, the branches that keep growing, the music studio */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const chamber = read("src/components/mirror/world/ReflectChamber.tsx");
const live = read("src/components/mirror/world/useMirrorLive.ts");
const css = read("src/app/globals.css");
const chrome = read("src/components/mirror/landing/CrystalChrome.tsx");

test("the hall's tray knows it is in the hall, so language, music, the darker hall and the cables show", () => {
  assert.match(chamber, /import \{ ChromeContext \} from "@\/components\/mirror\/landing\/CrystalChrome"/);
  assert.match(chamber, /<ChromeContext\.Provider value=\{chromeValue\}>[\s\S]{0,120}\{controls\}/);
  assert.match(chamber, /useMemo\(\(\) => \(\{ surface: "interplanetary" \}\), \[\]\)/);
  /* the tray's hall-only items read exactly that */
  assert.match(chrome, /const inHall = chrome\.surface === "interplanetary"/);
  for (const id of ["hall-language", "hall-music", "hall-dark-toggle", "orb-cables-toggle"]) assert.ok(chrome.includes(id), id);
});

test("the cables are on unless the visitor turned them off, and keep below the top buttons", () => {
  assert.match(read("src/lib/orb/orb-prefs-store.ts"), /hudModeEnabled: raw\.hudModeEnabled !== false/);
  assert.match(read("src/components/mirror/world/orb/OrbCables.tsx"), /top: m === "side" \? 84 : 92,/);
});

test("the Mirror ring: a square stage around the Orb (circle 84%, planets at 33%, Orb 36%) sized to its room, the chat below or beside it", () => {
  assert.match(chamber, /const orbD = Math\.round\(S \* 0\.36\);/);
  assert.match(chamber, /"--ring-s": `\$\{S\}px`/);
  assert.match(chamber, /talkTop = Math\.round\(Math\.min\(Math\.max\(natural, top0 \+ S0 \* 0\.84 \+ CALL_ROW \+ 6\), H - minChat\)\);/);
  assert.match(css, /\.mm-plate \{[^}]*width: calc\(var\(--ring-s, 600px\) \* \.84\)/);
  assert.match(css, /left: calc\(50% \+ var\(--px\) \* var\(--ring-s, 600px\) \* \.33\)/);
});

test("the orb's light sits in its middle: green, red, and orange on hold", () => {
  assert.match(chamber, /data-on=\{live\.held \? "hold" : awake \? "true" : busy \? "pending" : "false"\}/);
  assert.match(css, /\.rc-hall \.mq-state \{ top: var\(--orb-y, 50%\); left: var\(--orb-x, 50%\); transform: translate\(-50%, -50%\)/);
  assert.match(css, /\.rc-hall \.mq-state\[data-on="hold"\] \.mq-dot \{ background: #fb923c/);
});

test("on hold: quiet after the Mirror spoke, the microphone stops sending and wakes by itself, keeping the first word", () => {
  assert.match(live, /export const HOLD_AFTER_MS = 8000;/);
  assert.match(live, /mirrorDoneAtRef\.current > userVoiceAtRef\.current && now - mirrorDoneAtRef\.current > HOLD_AFTER_MS/);
  assert.match(live, /if \(heldRef\.current\) \{\s*holdBufRef\.current\.push\(e\.data\);/);
  assert.match(live, /for \(const f of kept\)/);
  assert.match(live, /return \{ status, veiled, held, mode,/);
  /* the line's end and every teardown clear the hold */
  assert.match(live, /heldRef\.current = false;\s*setHeldState\(false\);\s*holdBufRef\.current = \[\];/);
});

test("a question from a branch keeps the tree growing; closing the branches stops it", () => {
  assert.match(chamber, /const askFromBranch = useCallback\(\s*\(q: string\) => \{\s*setBranchFor\(null\);[\s\S]{0,200}treeNext\.current = here !== "book" && here !== "aether";\s*askFromCable\(q\);/);
  assert.match(chamber, /const closeBranches = useCallback\(\(\) => \{\s*treeNext\.current = false;/);
});

test("the founder's studio: own songs wait as drafts, publishing only shows or hides, the first songs are never dropped", () => {
  const house = read("src/lib/server/music/house.ts");
  const route = read("src/app/api/admin/house-songs/route.ts");
  const pub = read("src/app/api/music/house/route.ts");
  assert.match(house, /export function publishedTracks/);
  assert.match(house, /const house = publishedTracks\(state\);/, "only published house songs reach the hall");
  assert.match(house, /return \(await hallTracks\(\)\)\.some\(\(t\) => t\.file === file\)/);
  assert.match(pub, /const tracks = await hallTracks\(\);/);
  assert.match(route, /body\.action === "publish"/);
  assert.match(route, /body\.action === "create"/);
  assert.match(route, /custom: \[\.\.\.current\.custom, job\.id\]/);
  assert.match(route, /off: \[\.\.\.state\.off, \.\.\.fresh\]/);
  assert.match(route, /jobs: \[\.\.\.current\.jobs, \.\.\.jobs\]/);
  assert.ok(!/delete\(/.test(route), "nothing is deleted");
  assert.match(read("src/components/mirror/admin/FounderControlCenter.tsx"), /data-testid="fc-song-create"/);
});
