import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { sliceGrid, blankCell } from "../../src/lib/server/illustrate-cut.ts";
import { gridFor, paragraphsOf, illustratable } from "../../src/lib/mirror/illustrate-shared.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

/* a synthetic painted grid: busy (noisy) cells for the pictures, solid black for the unused ones, black gutters */
async function fakeGrid(cols, rows, painted) {
  const W = 1536, H = cols === 3 ? 1024 : 864;
  const cw = W / cols, ch = H / rows;
  const comps = [];
  for (let i = 0; i < painted; i++) {
    const w = Math.round(cw) - 16, h = Math.round(ch) - 16;
    const raw = Buffer.alloc(w * h * 3);
    for (let k = 0; k < raw.length; k++) raw[k] = (k * 7919 + i * 131) % 251;
    comps.push({ input: await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer(), left: Math.round((i % cols) * cw) + 8, top: Math.round(Math.floor(i / cols) * ch) + 8 });
  }
  return sharp({ create: { width: W, height: H, channels: 3, background: "#000" } }).composite(comps).png().toBuffer();
}

test("the grid's shape follows the count: 5–6 → 3×2, 7–8 → 4×2", () => {
  assert.deepEqual(gridFor(5), { cols: 3, rows: 2, aspect: "3:2" });
  assert.deepEqual(gridFor(6), { cols: 3, rows: 2, aspect: "3:2" });
  assert.deepEqual(gridFor(7), { cols: 4, rows: 2, aspect: "16:9" });
  assert.deepEqual(gridFor(8), { cols: 4, rows: 2, aspect: "16:9" });
});

test("paragraphs are split on blank lines, the same way on the server and the screen", () => {
  assert.deepEqual(paragraphsOf("One.\n\nTwo.\n  \nThree."), ["One.", "Two.", "Three."]);
});

test("the Aether, the Codex and the guest-only rooms never get pictures; the book only by its own setting", () => {
  assert.equal(illustratable(null), true);
  assert.equal(illustratable("akashic"), true);
  assert.equal(illustratable("aether"), false);
  assert.equal(illustratable("interplanetary"), false);
  const chamber = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(chamber, /illustratable\(scope\) && scope !== "book" && <IllustrateToggle/);
  assert.match(read("src/components/mirror/world/orb/BookMenu.tsx"), /setPref\("book"/);
});

test("the cutting machine keeps the painted cells in order and drops the blank ones", async () => {
  for (const [n, painted] of [[5, 5], [6, 4], [8, 8], [7, 6]]) {
    const g = gridFor(n);
    const cells = await sliceGrid(await fakeGrid(g.cols, g.rows, painted), n, g);
    assert.equal(cells.length, n);
    cells.forEach((c, i) => {
      if (i < painted) assert.match(c ?? "", /^data:image\/webp;base64,/, `cell ${i} of ${n}`);
      else assert.equal(c, null, `cell ${i} of ${n} should be blank`);
    });
  }
});

test("a flat or near-black cell is blank; a busy one is not", () => {
  const flat = { channels: [0, 1, 2].map(() => ({ stdev: 2, mean: 120 })) };
  const dark = { channels: [0, 1, 2].map(() => ({ stdev: 12, mean: 6 })) };
  const busy = { channels: [0, 1, 2].map(() => ({ stdev: 50, mean: 110 })) };
  assert.equal(blankCell(flat), true);
  assert.equal(blankCell(dark), true);
  assert.equal(blankCell(busy), false);
});

test("the route charges through the meter, gives everything back when nothing is painted, and checks the founder's limits first", () => {
  const r = read("src/app/api/mirror/illustrate/route.ts");
  assert.match(r, /meterRoute\("illustrate"/);
  assert.match(r, /ctx\.refund\(/);
  assert.match(r, /illustratedToday\(user\.id\)\) >= policy\.perDay/);
  assert.match(r, /!policy\.allow2k/);
  assert.match(read("src/lib/server/meter.ts"), /ILLUSTRATE/);
});

test("one picture request per answer, sent only after the words have finished", () => {
  const s = read("src/lib/mirror/illustrate-store.ts");
  assert.match(s, /get\(\)\.byTurn\[turnId\]\) return/);
  const c = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(c, /loading \|\| liveOn \|\| miniBusy\) return;/);
  assert.match(c, /last\.pending/);
});
