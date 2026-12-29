import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("private files are not served from the public folder", () => {
  assert.equal(existsSync(new URL("../../public/reflectme-full-replication-prompt.pdf", import.meta.url)), false);
  assert.equal(existsSync(new URL("../../public/ReflectMe-Final-Integration.zip", import.meta.url)), false);
});

test("the orb asks for the gentle graphics chip, caps at 60 fps and sleeps out of sight", () => {
  const s = read("src/components/mirror/world/LivingMirrorSphere.tsx");
  assert.match(s, /powerPreference: "low-power"/);
  assert.match(s, /perfLite\(\) \|\| coarse \? 1000 \/ 30 : 1000 \/ 60/);
  assert.match(s, /if \(!alive \|\| !visible \|\| document\.hidden\) return;/);
  assert.match(s, /document\.removeEventListener\("visibilitychange", back\)/);
});

test("the live line heals with a resumption handle and opens its steps together", () => {
  const live = read("src/components/mirror/world/useMirrorLive.ts");
  assert.match(live, /sessionResumptionUpdate/);
  assert.match(live, /if \(m\.goAway\) healRef\.current\(\)/);
  assert.match(live, /const keyAsk = mintKey\(null\)/);
  assert.match(live, /HIDDEN_IDLE_MS = 120_000/);
  assert.match(live, /in-app browser keeps the microphone closed/);
  const token = read("src/app/api/mirror-live/token/route.ts");
  assert.match(token, /sessionResumption: handle \? \{ handle \} : \{\}, contextWindowCompression: \{ slidingWindow: \{\} \}/);
});

test("the narrator waits for the voice list; hidden pages pause heavy animations", () => {
  assert.match(read("src/lib/browser-voice.ts"), /addEventListener\("voiceschanged"/);
  assert.match(read("src/lib/page-lifecycle.ts"), /dataset\.hiddenTab = "1"/);
  assert.match(read("src/app/globals.css"), /COOL PHONES \(audit 2026-12-16\)/);
});
