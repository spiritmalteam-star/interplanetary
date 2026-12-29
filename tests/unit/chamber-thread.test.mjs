import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the chamber keeps a finished reply: messages are chosen by identity, never by comparing device and server clocks", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.doesNotMatch(src, /openedAt/);
  /* (2026-12-19) the hall is the home: a restored conversation is shown, nothing hidden by a "before" set */
  assert.doesNotMatch(src, /before\.current\?\.has\(m\.id\)/);
});

test("the saved chats come home once per sign-in, never on the glance that follows a reply (it erased the newest exchange)", () => {
  const src = readFileSync("src/lib/mirror-store.ts", "utf8");
  assert.match(src, /if \(named && named !== chatsHomeFor\) get\(\)\.hydrateChats\(\);\s*chatsHomeFor = named;/);
});

test("the question stands at once and the answer grows on the glass, under the ids the finished exchange keeps", () => {
  const src = readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(src, /session\.activeQuery\.trim\(\)/);
  assert.match(src, /wordsOnly\(session\.streamText \?\? ""\)/);
  assert.match(readFileSync("src/lib/mirror-store.ts", "utf8"), /activeId: replyId/);
});

test("a crowded Z.ai stream is asked again on the rung that answers, with patience", () => {
  const src = readFileSync("src/lib/zai-client.ts", "utf8");
  assert.match(src, /const again = servedRung;/);
  assert.match(src, /withRetry\(ask, CROWDED_WAITS_MS\);/);
});
