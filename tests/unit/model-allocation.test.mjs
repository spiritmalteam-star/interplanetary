import test from "node:test";
import assert from "node:assert/strict";
import { tierForMode, tierForOperation } from "../../src/lib/model-allocation.ts";

test("Mirror, Prime's ordinary talk and Akashic ride the light rung", () => {
  for (const m of ["mirror", "absolute", "omni"]) assert.equal(tierForMode(m), "lite", m);
  for (const o of ["akashic", "akashic_chat"]) assert.equal(tierForOperation(o), "lite", o);
});

test("the six advanced workspaces ride the flash rung", () => {
  for (const m of ["hyperx", "forge", "manifesting", "quantum", "healx", "evolvemed"]) assert.equal(tierForMode(m), "flash", m);
  for (const o of ["dream_book", "invent_tool", "forge", "manifest", "particlex", "evolve_med"]) assert.equal(tierForOperation(o), "flash", o);
});

test("unassigned workspaces keep their existing provider (no tier)", () => {
  for (const m of ["healing", "artx", "unknown", "", null, undefined]) assert.equal(tierForMode(m), undefined, String(m));
  // Z.ai, fd44207 (2026-12-13): the Living Mirror chamber's own channel rides the flash rung on purpose
  assert.equal(tierForMode("interplanetary"), "flash");
  for (const o of ["transmission", "poem", "music", "tts", "visualize", "light_codes", "artx", "remedy", null]) assert.equal(tierForOperation(o), undefined, String(o));
});

import { parseAllocationOverrides, setAllocationOverrides, NO_OVERRIDES } from "../../src/lib/model-allocation.ts";
test("founder overrides win, bad entries are ignored, defaults return when cleared", () => {
  const o = parseAllocationOverrides({ modes: { hyperx: "lite", quantum: "zai", mirror: "gpt-9", "BAD KEY": "flash" }, operations: { dream_book: null } });
  assert.deepEqual(o.modes, { hyperx: "lite", quantum: null });
  setAllocationOverrides(o);
  assert.equal(tierForMode("hyperx"), "lite");
  assert.equal(tierForMode("quantum"), undefined); // pinned to Z.ai
  assert.equal(tierForMode("mirror"), "lite");      // invalid override ignored
  assert.equal(tierForOperation("dream_book"), undefined);
  setAllocationOverrides(NO_OVERRIDES);
  assert.equal(tierForMode("hyperx"), "flash");
  assert.deepEqual(parseAllocationOverrides("junk"), NO_OVERRIDES);
});
