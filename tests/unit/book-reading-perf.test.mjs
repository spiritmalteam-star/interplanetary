import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8");

test("a book in the Library opens straight into the Book's own pages, full screen", () => {
  const p = read("src/components/mirror/ProfilePage.tsx");
  assert.match(p, /const isBookChat = \(c: ShelfSummary\) => c\.scope === "book"/, "books written in the Book Mirror sit with the Books");
  assert.match(p, /\.filter\(\(c\) => !isBookChat\(c\)\)/, "and not among Conversations");
  assert.match(p, /new CustomEvent\("rm-open-book"/);
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /window\.addEventListener\("rm-open-book", onBook\)/);
  assert.match(rc, /setScope\("book"\);\s*setZoom\(true\)/);
});

test("reading like a book: buttons rest while scrolling down; the lamp dims or brightens and is remembered", () => {
  const l = read("src/components/mirror/world/orb/BookLamp.tsx");
  assert.match(l, /if \(d > 6 && y > 40\)/);
  assert.match(l, /if \(up > 28 \|\| y < 20\) onReading\(false\)/);
  assert.match(l, /e\.clientY - top < 44/, "the lamp is pulled from the top edge");
  assert.match(l, /localStorage\.setItem\(LIGHT_KEY/);
  assert.match(read("src/app/globals.css"), /\.rc-hall\[data-reading\] \.mq-stone \{ opacity: 0;/);
});

test("the Orb rests when nothing moves; phones draw gently; production stops logging every query", () => {
  const s = read("src/components/mirror/world/LivingMirrorSphere.tsx");
  assert.match(s, /const restGap = 1000 \/ 10;/);
  assert.match(s, /const gap = moving \? \(ease === 2 \? Math\.max\(activeGap, 1000 \/ 20\) : activeGap\) : restGap;/);
  /* between two pictures the page sleeps on a timer; after a quiet minute nothing is drawn (measured by qa/orb_rest_probe.py) */
  assert.match(s, /timer = window\.setTimeout\([^\n]*wait - 10\)/);
  assert.match(s, /const STILL_AFTER = 60_000;/);
  assert.match(s, /perfLite\(\) \|\| coarse \? 1 : 1\.5/);
  assert.match(read("src/lib/db.ts"), /log: process\.env\.NODE_ENV === 'production' \? \['warn', 'error'\] : \['query'\]/);
});

test("the branches retry once when an answer cannot be read, and never log the words", () => {
  for (const f of ["src/app/api/orb/branches/route.ts", "src/app/api/orb/grow/route.ts"]) {
    const r = read(f);
    assert.match(r, /looseObject\(raw\)/, f);
    assert.match(r, /raw = await ask\(/, f);
    assert.doesNotMatch(r, /console\.\w+\([^)]*raw\.slice\(0, [2-9]\d/, "only the shape is logged");
  }
});
