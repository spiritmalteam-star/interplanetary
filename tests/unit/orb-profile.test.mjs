import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveOrbProfile, tierFromPlan, musicVolumeNow, ORB_SCOPES, DEFAULT_PREFERENCES } from "../../src/lib/orb/orb-profile.ts";
import { parseCable } from "../../src/lib/orb/cables.ts";
import { ORB_WORDS } from "../../src/lib/orb/orb-words.ts";
import { sq } from "../../src/lib/i18n/dicts/sq.ts";
import { MINI_MIRRORS } from "../../src/lib/mirror/mini-mirrors.ts";

const base = { userId: "u1", displayName: "A", preferredLocale: "sq", planId: null, freeCreditsRemaining: 25, reflectionCost: 5, preferences: DEFAULT_PREFERENCES };

test("ten scopes, no Quantum, no Codex; every orb scope is a real mini Mirror", () => {
  assert.equal(ORB_SCOPES.length, 10);
  assert.ok(!ORB_SCOPES.includes("quantum") && !ORB_SCOPES.includes("codex"));
  const keys = new Set(MINI_MIRRORS.map((m) => m.key));
  for (const s of ORB_SCOPES) assert.ok(keys.has(s), s);
});

test("plans map to tiers; unknown is free", () => {
  assert.equal(tierFromPlan("FREE"), "free");
  assert.equal(tierFromPlan(undefined), "free");
  assert.equal(tierFromPlan("PRO"), "basic");
  assert.equal(tierFromPlan("explorer"), "basic");
  assert.equal(tierFromPlan("infinite-explorer"), "member_plus");
  assert.equal(tierFromPlan("BUSINESS"), "member_plus");
});

test("free visitors get the calm Mirror even if they ask for the HUD", () => {
  const p = deriveOrbProfile({ ...base, preferences: { ...DEFAULT_PREFERENCES, hudModeEnabled: true, fusedScopes: ["healx", "aether"] } });
  assert.equal(p.mode, "pasqyra");
  assert.equal(p.hudAvailable, false);
  assert.deepEqual(p.cables, ["suggest", "guidance"]);
  assert.deepEqual(p.activeFusedScopes, []);
  assert.equal(p.freeReflectionMoments, 5);
});

test("members get the HUD only when they turn it on", () => {
  const off = deriveOrbProfile({ ...base, planId: "PRO", preferences: { ...DEFAULT_PREFERENCES, hudModeEnabled: false } });
  assert.equal(off.mode, "pasqyra");
  assert.deepEqual(off.cables, [], "the switch off hides every line");
  const on = deriveOrbProfile({ ...base, planId: "PRO", preferences: { ...DEFAULT_PREFERENCES, hudModeEnabled: true } });
  assert.equal(on.mode, "hud");
  assert.deepEqual(on.cables, ["idea", "suggest", "book", "audio", "guidance"]);
  assert.deepEqual(on.unlockedScopes, ["healx", "particlex", "aether"]);
  assert.equal(on.fusionAvailable, false);
});

test("fusion: member plus, 2–3 unlocked scopes, no repeats, no strangers", () => {
  const p = deriveOrbProfile({ ...base, planId: "BUSINESS", preferences: { ...DEFAULT_PREFERENCES, fusedScopes: ["healx", "healx", "quantum", "aether", "invent", "book"] } });
  assert.deepEqual(p.activeFusedScopes, ["healx", "aether", "invent"]);
  assert.equal(p.orbStage, 4);
  const one = deriveOrbProfile({ ...base, planId: "BUSINESS", preferences: { ...DEFAULT_PREFERENCES, fusedScopes: ["healx"] } });
  assert.deepEqual(one.activeFusedScopes, []);
});

test("ducking lowers the music while someone speaks", () => {
  const p = deriveOrbProfile(base);
  assert.equal(musicVolumeNow(p, false), 0.6);
  assert.ok(Math.abs(musicVolumeNow(p, true) - 0.12) < 1e-9);
  const noDuck = deriveOrbProfile({ ...base, preferences: { ...DEFAULT_PREFERENCES, audioDuckingEnabled: false } });
  assert.equal(musicVolumeNow(noDuck, true), 0.6);
});

test("cables: the four kinds parse; video, other origins and half shapes are dropped", () => {
  assert.equal(parseCable({ kind: "idea", id: "a", title: "T", points: ["one"] })?.kind, "idea");
  assert.equal(parseCable({ kind: "book", id: "b", title: "T", page: 1, text: "…" })?.kind, "book");
  assert.equal(parseCable({ kind: "audio", id: "c", title: "T", src: "/api/music/x" })?.kind, "audio");
  assert.equal(parseCable({ kind: "guidance", id: "d", reason: "r", scope: "healx" })?.kind, "guidance");
  assert.deepEqual(parseCable({ kind: "guidance", id: "e", reason: "r", fuse: ["healx", "aether"] })?.fuse, ["healx", "aether"]);
  assert.equal(parseCable({ kind: "video", id: "v", src: "/x.mp4" }), null);
  assert.equal(parseCable({ kind: "audio", id: "c", title: "T", src: "https://evil.example/a.mp3" }), null);
  assert.equal(parseCable({ kind: "audio", id: "c", title: "T", src: "//evil.example/a.mp3" }), null);
  assert.equal(parseCable({ kind: "guidance", id: "d", reason: "r", scope: "codex" }), null);
  assert.equal(parseCable({ kind: "idea", id: "a", title: "T", points: [] }), null);
  assert.equal(parseCable(null), null);
});

test("every Orb word has its Shqip, and none speaks of AI or providers", () => {
  for (const w of ORB_WORDS) {
    assert.ok(typeof sq[w] === "string" && sq[w].length > 0, `missing sq: ${w}`);
    assert.doesNotMatch(w + " " + sq[w], /\b(AI|Claude|Gemini|Google|speculative)\b/i, w);
  }
  for (const m of MINI_MIRRORS) for (const s of [m.line, ...m.starters]) assert.ok(sq[s], `missing sq: ${s}`);
});

import { scopeOpenFor, tierNeededFor, highestTier, orbTiersOn } from "../../src/lib/orb/orb-profile.ts";

test("the founder's tiers: free = Mirror only; basic = music, HealX, ParticleX; middle = the rest; top = Evolve Med, Book, HyperX", () => {
  for (const k of ["healx", "book", "aether", "hyperx", "particlex"]) assert.equal(scopeOpenFor("free", k), false, k);
  for (const k of ["aether", "healx", "particlex"]) assert.equal(tierNeededFor(k), "basic", k);
  for (const k of ["interplanetary", "manifest", "invent", "akashic", "artx"]) assert.equal(tierNeededFor(k), "member", k);
  for (const k of ["evolvemed", "book", "hyperx"]) assert.equal(tierNeededFor(k), "member_plus", k);
  assert.ok(scopeOpenFor("member", "aether"), "each tier keeps everything below it");
  assert.ok(!scopeOpenFor("member", "book"));
  assert.ok(scopeOpenFor("member_plus", "hyperx"));
  assert.equal(scopeOpenFor("member_plus", "quantum"), false, "retired scopes open for no one");
  assert.equal(highestTier(["basic", "member_plus", "free"]), "member_plus");
  assert.equal(tierFromPlan("SEEKER"), "basic");
  assert.equal(tierFromPlan("OBSERVATORY_PRO"), "member");
});

test("the tiers are off until the founder turns them on", () => {
  assert.equal(orbTiersOn({}), false);
  assert.equal(orbTiersOn({ ORB_TIERS: "on" }), true);
});

import { cablesFrom } from "../../src/lib/orb/cables.ts";

test("the model's JSON becomes checked cables: idea, new paths, a guide (never to the scope you are in)", () => {
  const obj = { idea: { title: "Beings of light", points: ["Tall and luminous", "Shift colour with intent"] }, paths: ["How do they travel?", "What do they eat?", ""], guide: { scope: "interplanetary", reason: "Their worlds are mapped there." } };
  const c = cablesFrom(obj, "m1", null);
  assert.deepEqual(c.map((x) => x.kind), ["idea", "suggest", "guidance"]);
  assert.deepEqual(c[1].questions, ["How do they travel?", "What do they eat?"]);
  assert.deepEqual(cablesFrom(obj, "m1", "interplanetary").map((x) => x.kind), ["idea", "suggest"]);
  assert.deepEqual(cablesFrom({ guide: { scope: "codex", reason: "x" } }, "m1", null), []);
  assert.deepEqual(cablesFrom(null, "m1", null), []);
});

import { hallLayout, pickHall } from "../../src/lib/orb/hall-geometry.ts";

test("the crystal hall: the right picture for each screen, and the Orb floats just above the platform, centred", () => {
  assert.equal(pickHall(1920, 1080), "wide");
  assert.equal(pickHall(1024, 768), "square");
  assert.equal(pickHall(390, 844), "tall");
  for (const [w, h] of [[1920, 1080], [1885, 965], [1280, 720], [1024, 768], [820, 1180], [390, 844], [360, 640]]) {
    const L = hallLayout(w, h);
    assert.ok(Math.abs(L.orbX - w / 2) <= 1, `centred at ${w}x${h}`);
    const gap = L.platTop - (L.orbY + L.orbD / 2);
    assert.ok(gap > 0 && gap < L.orbD * 0.3, `floats above the platform at ${w}x${h} (gap ${gap})`);
    assert.ok(L.orbY - L.orbD / 2 > 0, `the Orb's top is on screen at ${w}x${h}`);
  }
});

import { hallMode, hallLayout as HL } from "../../src/lib/orb/hall-geometry.ts";

test("the chat beside the Orb never covers it; phones keep the chat on the floor", () => {
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [960, 800], [960, 900], [1440, 900], [2560, 1080]]) {
    assert.equal(hallMode(w, h), "side", `${w}x${h}`);
    const L = HL(w, h);
    const chatW = Math.min(420, Math.max(280, w * 0.26));
    assert.ok(L.orbX + L.orbD / 2 < w - 12 - chatW, `chat clear of the Orb at ${w}x${h}`);
  }
  for (const [w, h] of [[390, 844], [360, 640], [820, 1180], [768, 1024]]) assert.equal(hallMode(w, h), "stack", `${w}x${h}`);
  assert.equal(hallMode(844, 390), "side");
});

import { branchesFrom } from "../../src/lib/orb/cables.ts";

test("the branches board: a topic and up to four branches of two–three questions; anything malformed is dropped", () => {
  const tree = branchesFrom({ topic: "Plasma flames", branches: [{ title: "Deeper", steps: ["Why?", "How?", "When?", "Extra"] }, { title: "", steps: ["x"] }, { title: "Applied", steps: [] }, { title: "Wider", steps: ["What else?"] }] });
  assert.equal(tree.topic, "Plasma flames");
  assert.deepEqual(tree.branches.map((b) => b.title), ["Deeper", "Wider"]);
  assert.equal(tree.branches[0].steps.length, 3);
  assert.equal(branchesFrom({ topic: "x", branches: [] }), null);
  assert.equal(branchesFrom(null), null);
});
