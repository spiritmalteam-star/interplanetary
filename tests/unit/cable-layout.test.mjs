import test from "node:test";
import assert from "node:assert/strict";
import { layoutChips } from "../../src/lib/orb/cable-layout.ts";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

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

test("the DNA of the walk grows with the walk and takes the colours of the Mirrors explored", async () => {
  const { dnaOf } = await import("../../src/lib/orb/evolution-core.ts");
  const seed = dnaOf({ score: 0, exchanges: 0 });
  const deep = dnaOf({ score: 200, exchanges: 90, scopes: { book: 30, akashic: 12, mirror: 40 } });
  assert.equal(seed.stage, "seed");
  assert.equal(deep.stage, "radiance");
  assert.ok(deep.twists > seed.twists && deep.pairs > seed.pairs && deep.glow > seed.glow && deep.sparks > seed.sparks);
  assert.deepEqual(deep.explored, ["mirror", "book", "akashic"]);
  assert.ok(deep.progress > 0 && deep.progress < 1 && deep.toNext > 0);
});

test("the Codex is whole: 650 photographic civilisations (CIV-0001–0300 and CIV-0701–1100; the 3D-rendered CIV-0301–0700 removed), each with its four artworks and its full record, and the 80 entities", async () => {
  const fs = await import("node:fs");
  const idx = JSON.parse(fs.readFileSync("public/chronoscope/exopedia.json", "utf8"));
  assert.equal(idx.profiles.length, 650);
  assert.equal(idx.count, 650);
  assert.equal(new Set(idx.profiles.map((p) => p.i)).size, 650, "every id once");
  assert.ok(idx.profiles.every((p) => { const n = +p.i.slice(4); return n <= 300 || n >= 701; }), "no 3D-rendered CIV-0301–0700");
  assert.ok(idx.profiles.filter((p) => +p.i.slice(4) >= 701).every((p) => p.art.being.endsWith("-v002.webp")), "0701+ use the revised views");
  for (const p of idx.profiles) for (const v of ["being", "world", "life", "technology"]) assert.ok(fs.existsSync(`public/chronoscope/art/${p.art[v]}`), `${p.i} ${v}`);
  const ids = new Set();
  for (let i = 0; i < 28; i++) for (const r of JSON.parse(fs.readFileSync(`public/chronoscope/details/chunk-${String(i).padStart(3, "0")}.json`, "utf8"))) ids.add(r.i);
  for (const p of idx.profiles) assert.ok(ids.has(p.i), `${p.i} has its record`);
  assert.equal(JSON.parse(fs.readFileSync("src/lib/data/idm-archive.json", "utf8")).length, 80);
  const room = fs.readFileSync("src/components/mirror/world/ReflectChamber.tsx", "utf8");
  assert.match(room, /\{scope === "interplanetary" && <CodexLens lang=\{lang\} onClose=\{\(\) => choose\(null\)\} \/>\}/, "Interplanetary IS the Codex");
  assert.match(room, /if \(target === "interplanetary"\) \{\n      if \(here !== "interplanetary"\) choose\("interplanetary"\);\n      return true;/, "no Interplanetary chat: an ask for it opens the Codex");
  const lens = fs.readFileSync("src/components/mirror/world/codex/CodexLens.tsx", "utf8");
  assert.match(lens, /fetch\("\/api\/codex-chat"/, "each profile has its own bridge");
  assert.match(lens, /threadKey = \(id: string\) => `rm\.codex\.bridge\.\$\{id\}`/, "one thread per civilisation");
});

test("the Codex is light: no re-render on tilt or drag, five cards on screen, landscape art, and above the hall", () => {
  const lens = read("src/components/mirror/world/codex/CodexLens.tsx");
  assert.doesNotMatch(lens, /setTilt|setDragDx|deviceorientation/);
  assert.match(lens, /el\.style\.setProperty\("--cx-ty"/);
  assert.match(lens, /createPortal\(body, document\.body\)/);
  assert.match(lens, /el\.scrollTop = el\.scrollHeight/, "the bridge's log never scrolls the lens behind it");
  const css = read("src/app/globals.css");
  const cx = css.slice(css.indexOf("/* THE CODEX LENS"), css.indexOf("/* the suggestions step away"));
  assert.doesNotMatch(cx, /backdrop-filter|filter: brightness/);
  assert.match(cx, /aspect-ratio: 3 \/ 2/);
});

test("the suggestions step away while the ring of spheres is open", () => {
  const oc = read("src/components/mirror/world/orb/OrbCables.tsx");
  assert.match(oc, /data-away=\{ringOpen \|\| undefined\}/);
  assert.match(oc, /setRingOpen\(!!stack\?\.querySelector\("\.mm-ring"\)\)/);
});
