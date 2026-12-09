import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const u = JSON.parse(readFileSync(new URL("../../src/lib/universe/universe.json", import.meta.url), "utf8"));

test("the mosaic has 15 fragments: 14 traced + InDream, and Mirror OS only aliases Mirror", () => {
  assert.equal(u.fragments.length, 15);
  assert.equal(u.fragments.filter((f) => f.box && f.polygon).length, 14);
  const os = u.fragments.find((f) => f.id === "mirror-os");
  assert.equal(os.alias, true);
  assert.equal(os.route, "/mirror");
  assert.equal(u.fragments.find((f) => f.id === "indream").polygon, null);
});

test("every fragment resolves to a room; there are fourteen rooms with sections", () => {
  assert.equal(Object.keys(u.rooms).length, 14);
  for (const f of u.fragments) assert.ok(u.rooms[f.room], `${f.id} has no room`);
  for (const r of Object.values(u.rooms)) assert.ok(r.sections.length >= 6, r.id);
});

test("polygons are normalised and lie inside their own box", () => {
  for (const f of u.fragments.filter((f) => f.box)) {
    const [bx, by, bw, bh] = f.box;
    for (const [x, y] of f.polygon) {
      assert.ok(x >= bx - 1e-3 && x <= bx + bw + 1e-3, `${f.id} x`);
      assert.ok(y >= by - 1e-3 && y <= by + bh + 1e-3, `${f.id} y`);
    }
  }
});
