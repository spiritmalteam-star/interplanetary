import test from "node:test";
import assert from "node:assert/strict";
import { compose, isTall } from "../../src/lib/mirror/crystal-compose.ts";

const aspects = [2, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5];
const sizes = [[1440, 800], [1100, 560], [768, 1024], [390, 800], [320, 640]];

test("every window keeps every standing piece inside it", () => {
  for (const mode of ["assembled", "settled"])
    for (const [W, H] of sizes)
      for (const primary of [0, 3]) {
        const r = compose({ W, H, aspects, mode, primary });
        assert.equal(r.length, aspects.length);
        r.forEach((q, i) => {
          if (!q.show) return;
          assert.ok(q.x >= -2 && q.y >= -2 && q.x + q.w <= W + 2 && q.y + q.h <= H + 2, `${mode} ${W}x${H} p${primary} item ${i} out of window: ${JSON.stringify(q)}`);
        });
      }
});

test("focus gives the plate the window and tucks the rest away", () => {
  const r = compose({ W: 1000, H: 700, aspects, mode: "focus", primary: 0 });
  assert.equal(r[0].show, 1);
  assert.ok(r.slice(1).every((q) => q.show === 0));
});

test("the chosen fragment takes the plate", () => {
  const a = compose({ W: 1440, H: 800, aspects, mode: "assembled", primary: 0 });
  const b = compose({ W: 1440, H: 800, aspects, mode: "assembled", primary: 2 });
  assert.ok(Math.abs(a[0].w - b[2].w) < 1 && Math.abs(a[0].h - b[2].h) < 1);
});

test("phones reassemble vertically", () => {
  assert.ok(isTall(390, 800) && !isTall(1440, 800));
});
