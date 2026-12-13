import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the chamber keeps a finished reply: messages are chosen by identity, never by comparing device and server clocks", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.doesNotMatch(src, /openedAt/);
  assert.match(src, /before\.current\?\.has\(m\.id\)/);
});
