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

import { isPetalSet } from "../../src/lib/mirror/crystal-compose.ts";

test("petal sets interlock with the plate, in every arrangement, at every size", () => {
  const sets = { akashic: [2.01, 1.03, 0.97, 1.03, 1.02], books: [2.08, 1.01, 1.03, 1.0, 1.0, 2.9], aether: [2.07, 1.0, 1.03, 1.02, 1.03, 2.9] };
  const arr = { akashic: "flank", books: "spine", aether: "band" };
  for (const [name, aspects] of Object.entries(sets)) {
    assert.ok(isPetalSet(aspects));
    for (const n of [aspects.length - 1, 2, 1]) {
      const as = aspects.slice(0, n + 1);
      for (const [W, H] of [[280, 560], [320, 640], [390, 800], [430, 900], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1300]]) {
        const r = compose({ W, H, aspects: as, mode: "assembled", primary: 0, arrange: arr[name] });
        const plate = r[0];
        const tag = `${name} n=${n} ${W}x${H}`;
        assert.ok(plate.w * plate.h > W * H * 0.5, `plate share ${tag} ${Math.round((plate.w * plate.h) / (W * H) * 100)}%`);
        for (let i = 1; i < r.length; i++) {
          const p = r[i];
          assert.ok(p.x >= -0.5 && p.x + p.w <= W + 0.5 && p.y >= -0.5 && p.y + p.h <= H + 0.5, `jewel ${i} inside ${tag}`);
          assert.ok(p.w >= 44 && p.h >= 44, `jewel ${i} >=44 ${tag}`);
          // the edges meet: every jewel's box reaches into the plate's box (no gap between them)
          const touch = p.x <= plate.x + plate.w + 1 && plate.x <= p.x + p.w + 1 && p.y <= plate.y + plate.h + 1 && plate.y <= p.y + p.h + 1;
          const meets = (q) => p.x <= q.x + q.w + 2 && q.x <= p.x + p.w + 2 && p.y <= q.y + q.h + 2 && q.y <= p.y + p.h + 2;
          // one connected mosaic: a jewel meets the plate, or a neighbour that does (second rows on very narrow phones)
          assert.ok(touch || r.some((q, k) => k !== i && k !== 0 && q.show && meets(q)), `jewel ${i} is part of the mosaic ${tag}`);
          for (let j = i + 1; j < r.length; j++) {
            const q = r[j];
            const ix = Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x));
            const iy = Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
            assert.ok(ix * iy <= 0.3 * Math.min(p.w * p.h, q.w * q.h), `jewels ${i}/${j} overlap too much ${tag}`);
          }
        }
      }
    }
    const f = compose({ W: 390, H: 800, aspects, mode: "focus", primary: 0, arrange: arr[name] });
    assert.ok(f.slice(1).every((p) => p.show === 0), "immersive hides jewels");
  }
});

test("orbit: the observatory's pieces stay inside the window, alternate in size, tuck under the plate and never cover its middle", () => {
  const asp = [2.18, 2.53, 2.94, 3.0, 2.9, 3.1, 3.13];
  for (const mode of ["assembled", "settled"])
    for (const [W, H] of [[1100, 560], [1440, 800], [1920, 1000], [1200, 900]]) {
      const r = compose({ W, H, aspects: asp, mode, primary: 0, arrange: "orbit" });
      const plate = r[0];
      assert.ok(plate.w >= W * 0.5 - 1, `${W}x${H}: the plate keeps half the window`);
      const sats = r.slice(1);
      sats.forEach((q, i) => {
        assert.equal(q.show, 1);
        assert.ok(q.x >= -2 && q.y >= -2 && q.x + q.w <= W + 2 && q.y + q.h <= H + 2, `${mode} ${W}x${H} sat ${i + 1}: ${JSON.stringify(q)}`);
        const mid = W / 2;
        assert.ok(q.x + q.w <= mid + plate.w * 0.1 || q.x >= mid - plate.w * 0.1, "no piece covers the plate's middle");
        assert.ok(Math.abs(q.w / q.h - asp[i + 1] / 1) < asp[i + 1] * 0.02 + 0.2, "the art keeps its own ratio");
      });
      const widths = new Set(sats.map((q) => Math.round(q.w)));
      assert.ok(widths.size >= 3, "sizes alternate, not a tidy stack");
    }
  // phones reassemble vertically, as every workplace does
  const tall = compose({ W: 390, H: 800, aspects: asp, mode: "assembled", primary: 0, arrange: "orbit" });
  assert.ok(tall.slice(1).every((q) => q.show === 1 && q.y > tall[0].y));
});

test("lab: the stations stand as a coil beside a wide drafting table, inside the window, never over the table's middle", () => {
  const asp = [1.97, 2.53, 2.94, 3.03, 2.91, 3.13, 3.13];
  for (const mode of ["assembled", "settled"])
    for (const [W, H] of [[1100, 560], [1440, 800], [1920, 1000], [1200, 900]]) {
      const r = compose({ W, H, aspects: asp, mode, primary: 0, arrange: "lab" });
      const plate = r[0];
      assert.ok(plate.w >= W * 0.5 - 1, `${W}x${H}: the table keeps half the window (${plate.w})`);
      assert.ok(plate.x + plate.w <= W + 1 && plate.x >= 0);
      const sats = r.slice(1);
      sats.forEach((q, i) => {
        assert.equal(q.show, 1);
        assert.ok(q.x >= -2 && q.y >= -2 && q.x + q.w <= W + 2 && q.y + q.h <= H + 2, `${mode} ${W}x${H} #${i + 1}: ${JSON.stringify(q)}`);
        assert.ok(q.x + q.w <= plate.x + plate.w * 0.2, "a station never reaches the table's middle");
      });
      const xs = sats.map((q) => Math.round(q.x));
      assert.ok(Math.max(...xs) - Math.min(...xs) >= 8, "the column curves like a coil, it is not a straight stack");
      const mid = xs[Math.floor(xs.length / 2)];
      assert.ok(mid >= xs[0] && mid >= xs[xs.length - 1], "the coil bulges toward the table in the middle");
    }
  const tall = compose({ W: 390, H: 800, aspects: asp, mode: "assembled", primary: 0, arrange: "lab" });
  assert.ok(tall.slice(1).every((q) => q.show === 1 && q.y > tall[0].y));
});

test("gallery: the windows hang along a rail across the top, sagging like a garland, with the canvas standing beneath", () => {
  const asp = [2.06, 2.53, 2.94, 3.03, 2.91, 3.13, 3.13];
  for (const mode of ["assembled", "settled"])
    for (const [W, H] of [[1100, 560], [1440, 800], [1920, 1000], [1200, 900]]) {
      const r = compose({ W, H, aspects: asp, mode, primary: 0, arrange: "gallery" });
      const plate = r[0];
      assert.ok(plate.h >= H * 0.6, `${W}x${H}: the canvas keeps most of the height (${plate.h})`);
      assert.ok(plate.x >= 0 && plate.x + plate.w <= W + 1);
      const sats = r.slice(1);
      sats.forEach((q, i) => {
        assert.equal(q.show, 1);
        assert.ok(q.x >= -2 && q.y >= -2 && q.x + q.w <= W + 2 && q.y + q.h <= H + 2, `${mode} ${W}x${H} #${i + 1}: ${JSON.stringify(q)}`);
        assert.ok(q.y + q.h <= plate.y + plate.h * 0.25, "a window hangs above the canvas, only tucking under its top edge");
        assert.ok(q.h >= 44, "a window stays a finger-sized target");
      });
      const spread = Math.max(...sats.map((q) => q.x + q.w)) - Math.min(...sats.map((q) => q.x));
      assert.ok(spread >= W * 0.9, "the rail runs across the whole width");
      const ys = sats.map((q) => q.y);
      assert.ok(ys[Math.floor(ys.length / 2)] > ys[0] && ys[Math.floor(ys.length / 2)] > ys[ys.length - 1], "the rail sags in the middle");
    }
  const tall = compose({ W: 390, H: 800, aspects: asp, mode: "assembled", primary: 0, arrange: "gallery" });
  assert.ok(tall.slice(1).every((q) => q.show === 1 && q.y > tall[0].y));
});

test("compass: four stations stand at the rose's points, the plate keeps the centre", () => {
  const asp = [2.0, 2.53, 2.94, 3.03, 2.91];
  for (const mode of ["assembled", "settled"])
    for (const [W, H] of [[1100, 560], [1440, 800], [1920, 1000], [1200, 900]]) {
      const r = compose({ W, H, aspects: asp, mode, primary: 0, arrange: "compass" });
      const plate = r[0];
      assert.ok(plate.w >= W * 0.6 && plate.h >= (H - 8) * 0.6, `${mode} ${W}x${H}: the plate keeps most of both axes (${plate.w}x${plate.h})`);
      assert.ok(plate.x >= 0 && plate.x + plate.w <= W + 1 && plate.y >= 0 && plate.y + plate.h <= H + 1);
      const sats = r.slice(1);
      sats.forEach((q, i) => {
        assert.equal(q.show, 1);
        // visual footprint (east/west arms are turned upright)
        const upright = Math.abs(Math.abs(q.rot) - 90) < 5;
        const fw = upright ? q.h : q.w, fh = upright ? q.w : q.h;
        const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
        assert.ok(cx - fw / 2 >= -3 && cx + fw / 2 <= W + 3 && cy - fh / 2 >= -3 && cy + fh / 2 <= H + 3, `${mode} ${W}x${H} #${i + 1} stays inside: ${JSON.stringify(q)}`);
        assert.ok(Math.min(fw, fh) >= 44, "an arm stays a finger-sized target");
      });
      const rots = sats.map((q) => Math.round(q.rot));
      assert.ok(rots[1] > 80 && rots[3] < -80, "east stands upright to the right, west to the left");
      assert.ok(r[1].y < plate.y && r[3].y + r[3].h > plate.y + plate.h, "north above the plate, south below it");
    }
  const tall = compose({ W: 390, H: 800, aspects: asp, mode: "assembled", primary: 0, arrange: "compass" });
  assert.ok(tall.slice(1).every((q) => Math.abs(q.rot) < 5), "phones keep the vertical reassembly, no rose");
});
