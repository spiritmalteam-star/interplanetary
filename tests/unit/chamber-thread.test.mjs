import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the chamber keeps a finished reply: messages are chosen by identity, never by comparing device and server clocks", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.doesNotMatch(src, /openedAt/);
  assert.match(src, /before\.current\?\.has\(m\.id\)/);
});

test("no picture chrome: Back, Configuration and world crowns are drawn icons", () => {
  const chrome = readFileSync("src/components/mirror/landing/CrystalChrome.tsx", "utf8");
  assert.doesNotMatch(chrome, /back\.webp|configuration\.webp/);
  for (const p of ["src/components/mirror/world/CrystalWorld.tsx", "src/components/mirror/world/ReflectChamber.tsx"]) {
    assert.doesNotMatch(readFileSync(p, "utf8"), /final\/nav\/back\.webp/, p);
  }
  assert.doesNotMatch(readFileSync("src/components/mirror/LightCodesView.tsx", "utf8"), /final\/nav\/\$\{name\}\.webp/);
});
