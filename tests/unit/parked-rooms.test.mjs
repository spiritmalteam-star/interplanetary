import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("a room that is only being kept pays no frame clock: the visual-only loops ask whether anyone can see them", () => {
  const helper = read("src/lib/page-lifecycle.ts");
  assert.match(helper, /export function watchSeen\(/);
  assert.match(helper, /IntersectionObserver/);
  // starts true: a loop is never late to paint, and an unsupported browser keeps painting
  assert.match(helper, /current: true/);
  for (const f of [
    "src/components/mirror/music/VisualizerCanvas.tsx",
    "src/components/mirror/music/VizPanel.tsx",
    "src/components/mirror/ScopeLabDeck.tsx",
  ]) {
    const src = read(f);
    assert.match(src, /import \{ watchSeen \} from "@\/lib\/page-lifecycle"/, `${f} asks the shared helper`);
    assert.match(src, /seen\.current/, `${f} rests while unseen`);
    assert.match(src, /seen\.stop\(\)/, `${f} releases the observer on cleanup`);
  }
});

test("playback and the work never depend on being seen", () => {
  // the persistence law: parked rooms keep weaving, downloading and playing. The player's clock and the audio chain must not read the flag.
  for (const f of ["src/lib/player-store.ts", "src/lib/audio/analyser.ts", "src/lib/download-works.ts"]) {
    let src = "";
    try { src = read(f); } catch { continue; }
    assert.equal(/watchSeen/.test(src), false, `${f} must not pause on visibility`);
  }
});
