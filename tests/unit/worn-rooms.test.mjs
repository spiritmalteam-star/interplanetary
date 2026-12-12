import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("ParticleX and EvolveMed keep ONE way back when a mosaic piece wears them", () => {
  // the piece's frame holds the Back; the room's own Back stood on top of it and left the frame open over the chat
  for (const f of ["src/components/mirror/ParticleX.tsx", "src/components/mirror/EvolveMed.tsx"]) {
    const src = read(f);
    assert.match(src, /useFragments\(\(s\) => s\.active !== null\)/, `${f} knows when a piece wears it`);
    assert.match(src, /wornByPiece \?/, `${f} drops its own Back while worn`);
  }
});

test("the reconnected engines and System are doors of the workspace registry", () => {
  const ws = read("src/lib/mirror/workspaces.ts");
  assert.match(ws, /import\("@\/components\/mirror\/ParticleX"\)/);
  assert.match(ws, /import\("@\/components\/mirror\/EvolveMed"\)/);
  assert.match(ws, /system: \{/);
  const order = ws.match(/WORKSPACE_ORDER[^=]*=\s*\[([\s\S]*?)\]/);
  assert.ok(order && /"system"/.test(order[1]), "System stands in WORKSPACE_ORDER");
});

test("a tab piece that IS the opened room keeps its frame, kitted or not", () => {
  const src = readFileSync(new URL("../../src/components/mirror/UrlRooms.tsx", import.meta.url), "utf8");
  /* the room is matched through its host (the Codex register lives inside the Interplanetary crystal, #110) */
  assert.match(src, /cur\.entrance\.key === (tab|host)\) return;/);
  assert.doesNotMatch(src, /cur\.entrance\.key === (tab|host) && wornKit\(cur\.id\)\) return;/);
});
