import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the chamber keeps a finished reply: messages are chosen by identity, never by comparing device and server clocks", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.doesNotMatch(src, /openedAt/);
  /* (2026-12-19) the hall is the home: a restored conversation is shown, nothing hidden by a "before" set */
  assert.doesNotMatch(src, /before\.current\?\.has\(m\.id\)/);
});
