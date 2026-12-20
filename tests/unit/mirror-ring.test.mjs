import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scopes = readFileSync(new URL("../../src/components/mirror/world/OrbScopes.tsx", import.meta.url), "utf8");
const chamber = readFileSync(new URL("../../src/components/mirror/world/ReflectChamber.tsx", import.meta.url), "utf8");
const sphere = readFileSync(new URL("../../src/components/mirror/world/LivingMirrorSphere.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const mini = readFileSync(new URL("../../src/lib/mirror/mini-mirrors.ts", import.meta.url), "utf8");

test("the ring is always there: no hold, no double tap, no open state; one tap on the Orb answers at once", () => {
  assert.doesNotMatch(scopes, /HOLD_MS|DOUBLE_MS|setOpen|tapTimer/);
  assert.match(scopes, /if \(Date\.now\(\) - p\.at > TAP_MS \|\| Math\.hypot\(dx, dy\) > 12\) return;\n\s*onTap\?\.\(\);/);
  assert.match(scopes, /<nav ref=\{navRef\} className="mm-planets"/);
});

test("eleven planets, clockwise from 12 o'clock in the brief's order, each with its sign and colour; planets never start the call", () => {
  const order = [...mini.matchAll(/\n    key: "([a-z]+)",/g)].map((m) => m[1]);
  assert.deepEqual(order, ["akashic", "book", "invent", "manifest", "healx", "hyperx", "interplanetary", "aether", "artx", "evolvemed", "particlex"]);
  assert.match(scopes, /const a = \(i \/ n\) \* Math\.PI \* 2 - Math\.PI \/ 2 \+ spin;/);
  for (const k of order) assert.match(scopes, new RegExp(`\\b${k}: \\{ icon: \\w+, color: "#[0-9a-f]{6}" \\}`));
  assert.match(scopes, /onPointerDown=\{\(e\) => \{\n\s*e\.stopPropagation\(\);\n\s*turnStart\(e\);/);
  assert.match(scopes, /if \(locked\) toShop\(m\.key\);/);
  assert.match(css, /\.mm-planet \{[^}]*min-width: 44px; min-height: 44px;/);
});

test("the Orb wears the chosen Mirror's colour (shader), and the old hue turn no longer twists it", () => {
  assert.match(chamber, /color=\{planetColor\(scope\)\}/);
  assert.match(sphere, /tint = mix\(tint, uScope, uScopeAmt \* 0\.85\);/);
  assert.match(css, /\.rc-hall\[data-scope\] \.rc-sphere \{ filter: none; \}/);
});

test("the Orb opens the central Mirror; Call / End stand under the Mirror's name; the ring turns under a finger; planets are matte", () => {
  assert.match(chamber, /onTap=\{\(\) => enter\(null\)\}/);
  assert.match(chamber, /<div className="rc-call"/);
  assert.match(chamber, /data-testid="rc-entangle"/);
  assert.match(chamber, /data-testid="rc-sleep"/);
  assert.match(chamber, /"--call-top": `\$\{Math\.round\(cy \+ S \* 0\.42 \+ 8\)\}px`/);
  assert.match(scopes, /const a = \(i \/ n\) \* Math\.PI \* 2 - Math\.PI \/ 2 \+ spin;/);
  assert.match(scopes, /if \(turned\.current\) return;/);
  assert.match(css, /\.mm-plate \{[^}]*pointer-events: auto; touch-action: none;/);
  assert.doesNotMatch(css, /mm-planet__ball::after/);
});

test("the suggestions have their own row; the old double-tap hint is gone in every language", () => {
  assert.match(chamber, /\{rowMode && cablesOn && \(\n\s*<SuggestionRow/);
  assert.match(chamber, /<p>\{t\("Press Entangle to speak with the Mirror\."\)\}<\/p>/);
  for (const l of ["sq", "de", "es", "fr", "pt", "nl", "ru", "ar", "hi", "zh"]) {
    const d = readFileSync(new URL(`../../src/lib/i18n/dicts/${l}.ts`, import.meta.url), "utf8");
    assert.doesNotMatch(d, /Touch the orb twice/, l);
    assert.match(d, /"Tap to talk": "/, l);
  }
});

test("Entangle / Veil name the line's button; the Cables switch shows or hides the suggestions; no glass sound or visuals switch", () => {
  assert.match(chamber, /<span>\{t\("Entangle"\)\}<\/span>/);
  assert.match(chamber, /t\("Veil"\)/);
  assert.match(chamber, /\{rowMode && cablesOn && \(\n\s*<SuggestionRow/);
  const tray = readFileSync(new URL("../../src/components/mirror/landing/CrystalChrome.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(tray, /t\("Glass sound"\)|t\("Living visuals"\)/);
  const glass = readFileSync(new URL("../../src/lib/mirror/glass-audio.ts", import.meta.url), "utf8");
  assert.match(glass, /export function bootSound\(\): boolean \{\n  on = false;/);
});

test("a live line refused at the door is told in words and members continue on the house line; a plan-locked voice is said plainly", () => {
  const live = readFileSync(new URL("../../src/components/mirror/world/useMirrorLive.ts", import.meta.url), "utf8");
  assert.match(live, /console\.warn\("\[mirror-live\] line refused:"/);
  assert.doesNotMatch(live, /The live voice is resting just now/);
  assert.match(live, /if \(early \|\| code === 1011\) \{/);
  assert.match(live, /onLostRef\.current\?\.\(reason\);/);
  assert.match(live, /if \(lostBeforeLiveRef\.current !== null\) \{/);
  assert.match(live, /Speaking with this Mirror opens with membership/);
  assert.match(chamber, /if \(!ok && !isGuest\(\) && !live\.wasLocked\(\)\) void voice\.bridge\(\);/);
  assert.match(chamber, /lostToHouse\.current = \(\) => \{\n\s*if \(!isGuest\(\)\) void voice\.bridge\(\);/);
  assert.match(chamber, /data-testid="rc-call-why"/);
});
