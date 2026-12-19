import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fallbackTitles, titleFromWords, titlesFrom } from "../../src/lib/server/music/titles.ts";
const read = (f) => readFileSync(f, "utf8");

test("songs are named for their vibe: each its own title, never a bare 'II'", () => {
  assert.deepEqual(titlesFrom('["Tidal Lullaby","Salt and Moonlight","Harbor of Sleep"]', 3), ["Tidal Lullaby", "Salt and Moonlight", "Harbor of Sleep"]);
  assert.deepEqual(titlesFrom('```json\n{"titles":["1. Deti","Deti"]}\n```', 2), null, "duplicates are not two titles");
  assert.equal(titlesFrom("no list here", 1), null);
  assert.equal(titleFromWords("make me a song about the sea at night"), "Sea night");
  assert.deepEqual(fallbackTitles("këngë për detin e qetë", 3), ["Këngë për detin e · Opening", "Këngë për detin e · Pulse", "Këngë për detin e · Flow"]);
  assert.match(read("src/lib/server/music/job.ts"), /title: titles\[index\] \?\? null/);
  assert.match(read("src/lib/server/music/interpreter.ts"), /title: base\.title\.trim\(\) \? base\.title/);
});

test("the app's language comes first: the account never overwrites the device's choice", () => {
  const st = read("src/lib/mirror-store.ts");
  assert.match(st, /if \(deviceLang && isLanguageCode\(deviceLang\)\) \{\s*if \(s\.language !== deviceLang\) void get\(\)\.pushSettings\(\);/);
  assert.doesNotMatch(read("src/components/mirror/ProfilePage.tsx"), /<LanguageButton/, "one place to choose: the app's settings");
});

test("a new language opens a clean conversation; the old one is kept first", () => {
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /useOrbCables\.getState\(\)\.clear\(\);\s*newConversation\(\);/);
  assert.match(rc, /pendingSave\.current\?\.\(\);\s*convGen\.current \+= 1;/, "a waiting save is kept before the new page");
  assert.match(rc, /if \(saved && convGen\.current === gen\) \{\s*chatIds\.current\[key\] = saved;/, "a late save never lands on the new conversation");
});

test("entangling: a pulse in the hand, a larger breathing Orb; at rest it gathers itself", () => {
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /navigator\.vibrate\?\.\(\[35, 45, 70\]\)/);
  assert.match(rc, /const breath = 0\.16 \+ 0\.09 \* Math\.sin/);
  const css = read("src/app/globals.css");
  assert.match(css, /\.rc-hall\[data-awake="true"\] \.mq-sphere \{ transform: scale\(1\.07\); \}/);
  assert.match(css, /\.rc-hall \.mq-sphere \{ transition: transform \.9s[^}]*transform: scale\(\.95\)/);
  assert.match(css, /\.mm-rest \{ top: 50%; bottom: auto; transform: translate\(-50%, -50%\); \}/, "the countdown sits at the sphere's heart");
  assert.match(css, /1\.25 \* \(100% - 6px - var\(--plat-bottom, 70%\)\)/, "the phone chat is a quarter taller");
});

test("the voice comes first: music whispers under a live call or the Mirror's voice", () => {
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /setDuck\(duckOn && \(liveOn \|\| voiceSpeaking\) \? 0\.1 : narrating \? 0\.12 : 1\)/);
  const p = read("src/lib/orb/music-player-store.ts");
  assert.match(p, /a\.volume = get\(\)\.volume \* get\(\)\.duck;/);
  assert.doesNotMatch(p, /HOUSE_PLAYLIST/, "no stand-in tones: the hall plays only real songs");
  assert.match(read("src/components/mirror/landing/CrystalChrome.tsx"), /data-testid="hall-music"/);
});

test("the house's ten songs: founder-made, never charged; with the founder's library, the only songs anyone may play without owning them", () => {
  const house = read("src/lib/server/music/house.ts");
  assert.equal([...house.matchAll(/count: (\d+)/g)].reduce((n, m) => n + Number(m[1]), 0), 10);
  assert.match(read("src/lib/server/music/job.ts"), /const spend = house \? \{ ok: true as const, ledgerId: null \} : await spendWalletCredits/);
  assert.match(read("src/app/api/music-audio/[file]/route.ts"), /if \(!admin && !\(await isHouseFile\(file\)\)\)/);
  const r = read("src/app/api/admin/house-songs/route.ts");
  assert.equal((r.match(/if \(!\(await isAdminRequest\(req\)\)\) return/g) ?? []).length, 2, "founder only, both ways");
  assert.match(r, /jobs\.push\(job\.id\);\s*await writeHouse/, "named as house jobs before any song is claimed");
  /* the hall plays the house's songs and the founder's library — never stand-in tones */
  assert.match(house, /const v = \[\.\.\.house, \.\.\.library\.filter/);
  assert.match(house, /where: \{ userId: founder\.id, status: \{ in: \["ready", "mirrored"\] \}, localFile: \{ not: null \} \}/);
  assert.match(read("src/components/mirror/world/orb/AetherMusic.tsx"), /fetch\("\/api\/music\/house"\)/);
});
