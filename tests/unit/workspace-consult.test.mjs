import test from "node:test";
import assert from "node:assert/strict";
import { voiceFor, tierForWorkspace, isFreeWorkspace, WORKSPACE_KEYS } from "../../src/lib/agents/workspace-consult.ts";

test("every consultable workspace resolves to its allocated tier", () => {
  for (const k of ["hyperx", "quantum", "healx", "manifest", "invent"]) assert.equal(tierForWorkspace(k), "flash", k);
  assert.equal(tierForWorkspace("akashic"), "lite");
});
test("unknown workspaces are rejected; Akashic alone is free", () => {
  assert.equal(voiceFor("nope"), null);
  assert.equal(voiceFor(5), null);
  assert.equal(isFreeWorkspace("akashic"), true);
  assert.equal(isFreeWorkspace("hyperx"), false);
  assert.equal(WORKSPACE_KEYS.length, 6);
});
