import test from "node:test";
import assert from "node:assert/strict";
import { KIT_VOICE, kitNote, voiceFor } from "../../src/lib/mirror/glass-audio.ts";

const KITS = ["mirror","hyperx","manifest","scopes","akashic","books","codex","indream","aether-music","gathering","invent","my-space","quantum","heal","particle-x","evolve-med","art","system"];

test("every kit has its own voice and a root note in a comfortable range", () => {
  for (const k of KITS) {
    const v = KIT_VOICE[k];
    assert.ok(v, k);
    assert.ok(v.root >= 240 && v.root <= 720, k);
    assert.ok(v.decay > 0.5 && v.decay < 3 && v.gain <= 1, k);
  }
  const sigs = new Set(KITS.map((k) => JSON.stringify([KIT_VOICE[k].root, KIT_VOICE[k].scale, KIT_VOICE[k].partials])));
  assert.ok(sigs.size >= KITS.length - 1, "voices are distinct");
});
test("notes ascend with the step and stay audible and unharsh", () => {
  for (const k of KITS) {
    let prev = 0;
    for (let i = 0; i < 12; i++) { const f = kitNote(k, i); assert.ok(f > prev && f < 3500, `${k}:${i}`); prev = f; }
    assert.equal(kitNote(k, 0), voiceFor(k).root);
  }
});
test("unknown kit falls back to HyperX", () => { assert.equal(voiceFor("nope"), KIT_VOICE.hyperx); });
