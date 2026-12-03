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
  for (const m of ["interplanetary", "healing", "artx", "unknown", "", null, undefined]) assert.equal(tierForMode(m), undefined, String(m));
  for (const o of ["transmission", "poem", "music", "tts", "visualize", "light_codes", "artx", "remedy", null]) assert.equal(tierForOperation(o), undefined, String(o));
});
