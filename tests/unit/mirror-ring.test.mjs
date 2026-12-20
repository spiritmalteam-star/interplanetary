import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scopes = readFileSync(new URL("../../src/components/mirror/world/OrbScopes.tsx", import.meta.url), "utf8");
const chamber = readFileSync(new URL("../../src/components/mirror/world/ReflectChamber.tsx", import.meta.url), "utf8");
const sphere = readFileSync(new URL("../../src/components/mirror/world/LivingMirrorSphere.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const mini = readFileSync(new URL("../../src/lib/mirror/mini-mirrors.ts", import.meta.url), "utf8");

test("the ring is always there: no hold, no double tap, no open state; one tap on the Orb calls at once", () => {
  assert.doesNotMatch(scopes, /HOLD_MS|DOUBLE_MS|setOpen|tapTimer/);
  assert.match(scopes, /if \(Date\.now\(\) - p\.at > TAP_MS \|\| Math\.hypot\(dx, dy\) > 12\) return;\n\s*onTap\?\.\(\);/);
  assert.match(scopes, /<nav className="mm-planets"/);
});

test("eleven planets, clockwise from 12 o'clock in the brief's order, each with its sign and colour; planets never start the call", () => {
  const order = [...mini.matchAll(/\n    key: "([a-z]+)",/g)].map((m) => m[1]);
  assert.deepEqual(order, ["akashic", "book", "invent", "manifest", "healx", "hyperx", "interplanetary", "aether", "artx", "evolvemed", "particlex"]);
  assert.match(scopes, /const a = \(i \/ n\) \* Math\.PI \* 2 - Math\.PI \/ 2;/);
  for (const k of order) assert.match(scopes, new RegExp(`\\b${k}: \\{ icon: \\w+, color: "#[0-9a-f]{6}" \\}`));
  assert.match(scopes, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}/);
  assert.match(scopes, /if \(locked\) toShop\(m\.key\);/);
  assert.match(css, /\.mm-planet \{[^}]*min-width: 44px; min-height: 44px;/);
});

test("the Orb wears the chosen Mirror's colour (shader), and the old hue turn no longer twists it", () => {
  assert.match(chamber, /color=\{planetColor\(scope\)\}/);
  assert.match(sphere, /tint = mix\(tint, uScope, uScopeAmt \* 0\.85\);/);
  assert.match(css, /\.rc-hall\[data-scope\] \.rc-sphere \{ filter: none; \}/);
});

test("the Orb shows it can be touched: a sign inside it ('Tap to talk' / 'Tap to end') and a ring of light", () => {
  assert.match(chamber, /t\("Tap to end"\) : busy \? t\("Connecting…"\) : t\("Tap to talk"\)/);
  assert.match(css, /\.rc-hall \.mm-orb__hold::before \{[^}]*animation: mm-call 3s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\n  \.mm-planet__ball::after/);
});

test("the suggestions have their own row; the old double-tap hint is gone in every language", () => {
  assert.match(chamber, /\{rowMode && \(\n\s*<SuggestionRow/);
  assert.match(chamber, /<p>\{t\("Tap the orb to speak with the Mirror\."\)\}<\/p>/);
  for (const l of ["sq", "de", "es", "fr", "pt", "nl", "ru", "ar", "hi", "zh"]) {
    const d = readFileSync(new URL(`../../src/lib/i18n/dicts/${l}.ts`, import.meta.url), "utf8");
    assert.doesNotMatch(d, /Touch the orb twice/, l);
    assert.match(d, /"Tap to talk": "/, l);
  }
});
