import test from "node:test";
import assert from "node:assert/strict";
import { layoutChips } from "../../src/lib/orb/cable-layout.ts";

const chips = (n, w = 200, h = 46) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, w: w - (i % 3) * 30, h: h + (i % 2) * 18 }));

function check(placed, sizes, g) {
  const R = g.radius + g.gap;
  const rect = (p) => { const s = sizes.find((c) => c.id === p.id); return { l: p.left, t: p.top, r: p.left + s.w, b: p.top + s.h }; };
  for (const p of placed) {
    const a = rect(p);
    /* never inside the keep-out circle (the Orb and its ring of focused Mirrors) */
    const nx = Math.max(a.l, Math.min(g.cx, a.r));
    const ny = Math.max(a.t, Math.min(g.cy, a.b));
    assert.ok(Math.hypot(nx - g.cx, ny - g.cy) >= R - 1.5, `${p.id} enters the ring`);
    assert.ok(a.l >= 0 && a.r <= g.width && a.t >= g.top && a.b <= g.bottom, `${p.id} leaves the stage`);
    if (g.chatLeft) assert.ok(a.r <= g.chatLeft, `${p.id} reaches the chat`);
    for (const o of g.obstacles ?? []) assert.ok(a.r <= o.left || a.l >= o.left + o.width || a.b <= o.top || a.t >= o.top + o.height, `${p.id} covers an obstacle`);
    for (const q of placed) {
      if (q === p) continue;
      const b = rect(q);
      assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${p.id} overlaps ${q.id}`);
    }
  }
}

test("desktop: no chip touches the ring or another chip, and the side away from the chat holds twice as many as before", () => {
  const g = { mode: "side", width: 1360, height: 830, cx: 930, cy: 430, radius: 280, gap: 26, top: 84, bottom: 814, chatLeft: 1365, colW: 210, obstacles: [{ left: 860, top: 760, width: 140, height: 50 }] };
  const sizes = chips(26);
  const placed = layoutChips(sizes, g);
  check(placed, sizes, g);
  const left = placed.filter((p) => p.left < g.cx).length;
  assert.ok(left >= 18, `only ${left} on the left (the old layout stood at most 9 there)`);
});

test("desktop with the chat close: chips never reach it", () => {
  const g = { mode: "side", width: 1200, height: 760, cx: 760, cy: 400, radius: 250, gap: 26, top: 84, bottom: 744, chatLeft: 1100, colW: 210 };
  const sizes = chips(26);
  const placed = layoutChips(sizes, g);
  check(placed, sizes, g);
});

test("tablet: chips stand beside the ring and above it, never on it", () => {
  const g = { mode: "stack", width: 820, height: 640, cx: 410, cy: 380, radius: 230, gap: 16, top: 92, bottom: 628, colW: 220 };
  const sizes = chips(12, 190, 40);
  const placed = layoutChips(sizes, g);
  check(placed, sizes, g);
  assert.ok(placed.length >= 8, `tablet placed only ${placed.length}`);
  assert.ok(placed.some((p) => Math.abs(p.ay - g.cy) < g.radius), "some chips use the space beside the ring");
});

test("phone: what fits is placed, the rest is left out — nothing overlaps", () => {
  const g = { mode: "stack", width: 390, height: 520, cx: 195, cy: 330, radius: 170, gap: 16, top: 92, bottom: 508, colW: 179 };
  const sizes = chips(12, 175, 38);
  const placed = layoutChips(sizes, g);
  check(placed, sizes, g);
  assert.ok(placed.length >= 2 && placed.length <= 12);
});
