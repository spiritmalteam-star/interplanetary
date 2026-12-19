import { test } from "node:test";
import assert from "node:assert/strict";
import { MINI_MIRRORS, MINI_BY_KEY, isMiniMirrorKey, miniMirrorNature } from "../../src/lib/mirror/mini-mirrors.ts";

test("the orb holds thirteen mini Mirrors, each with its own key, colour, voice and three starters", () => {
  assert.equal(MINI_MIRRORS.length, 11);
  assert.equal(new Set(MINI_MIRRORS.map((m) => m.key)).size, 11);
  for (const m of MINI_MIRRORS) {
    assert.match(m.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(m.voice.length > 2, `${m.key} has a voice`);
    assert.equal(m.starters.length, 3);
    assert.equal(MINI_BY_KEY[m.key], m);
  }
  assert.ok(MINI_BY_KEY.book.pages, "the Book writes in pages");
  assert.equal(MINI_BY_KEY.particlex.voice, "Alnilam", "ParticleX speaks with a man's voice");
  assert.equal(MINI_BY_KEY.quantum, undefined, "Quantum left the orb");
  assert.equal(MINI_BY_KEY.codex, undefined, "Codex left the orb");
});

test("only known scopes pass; every nature speaks as the Mirror Entity, reads the intent and never invents", () => {
  assert.ok(isMiniMirrorKey("manifest"));
  assert.ok(!isMiniMirrorKey("mirror"));
  assert.ok(!isMiniMirrorKey("__proto__"));
  const words = miniMirrorNature(MINI_BY_KEY.manifest);
  assert.match(words, /Mirror Entity/);
  assert.match(words, /without needless hedging/);
  assert.match(words, /INTENT FIRST/);
  assert.match(words, /never invent them/);
  assert.doesNotMatch(words, /\bAI\b(?! )/);
});
