/* waiting and arriving in the hall (founder, 2026-12-29): a scene for every Mirror instead of three dots, words unveiled as they come,
   and the Orb's white circle while the central Mirror is open */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { burstsAfter, wordsOf, LIVE_LETTERS } from "../../src/lib/orb/stream-reveal.ts";
import { MINI_MIRRORS } from "../../src/lib/mirror/mini-mirrors.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const chamber = read("src/components/mirror/world/ReflectChamber.tsx");
const scenes = read("src/components/mirror/world/orb/ChannelingScene.tsx");
const css = read("src/app/globals.css");

test("every Mirror has its own scene, and the drawings are never part of the first load", () => {
  for (const k of ["mirror", ...MINI_MIRRORS.map((m) => m.key)]) assert.match(scenes, new RegExp(`\\n  ${k}: `), k);
  assert.match(chamber, /it\.text === "…" \? \(\s*<Channeling scene=\{scope \?\? "mirror"\}/);
  const waiting = read("src/components/mirror/world/orb/Channeling.tsx");
  assert.match(waiting, /const load = \(\) => import\("\.\/ChannelingScene"\);/);
  assert.doesNotMatch(waiting, /^import (?!type).*ChannelingScene/m);
});

test("an answer arrives whole: words split and joined give back the same text, and only the newest are unveiled", () => {
  const full = "  Breathe,\n\nand let the well-known   light in. 你好 ".repeat(60);
  let st = null;
  for (let i = 7; i < full.length + 7; i += 7) {
    const text = full.slice(0, i);
    st = burstsAfter(st, text);
    const cut = st.bursts[0] ?? text.length;
    const shown = text.slice(0, cut) + st.bursts.map((b, n) => wordsOf(text.slice(b, st.bursts[n + 1] ?? text.length)).join("")).join("");
    assert.equal(shown, text);
    assert.ok(text.length - cut <= LIVE_LETTERS);
  }
  assert.deepEqual(burstsAfter(st, "Something else").bursts, [], "a rewritten answer is shown plainly");
  assert.deepEqual(burstsAfter(null, "x".repeat(LIVE_LETTERS + 1)).bursts, [], "a whole page is not dealt out");
});

test("the Orb wears the white circle only while the central Mirror is open", () => {
  assert.match(read("src/components/mirror/world/OrbScopes.tsx"), /data-home=\{!current \|\| undefined\}/);
  assert.match(css, /\.mm-orb__hold\[data-home\]::after \{[^}]*opacity: 1/);
});

test("reduced motion rests the scenes and the words", () => {
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.rv, \.cs-wait/);
  assert.match(read("src/components/mirror/world/orb/channeling-scene.css"), /prefers-reduced-motion: reduce\) \{\n  \.cs-scene \* \{ animation: none !important; \}/);
});
