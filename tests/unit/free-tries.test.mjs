import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanExchange } from "../../src/lib/server/exchange-rules.ts";
import { PLAN_ONLY, TASTE_SPENT_ONCE, TASTE_SPENT_TODAY, engineCategory, tasteCategory, tasteRule } from "../../src/lib/server/taste-core.ts";
import { ORB_SCOPES } from "../../src/lib/orb/orb-profile.ts";

const read = (f) => readFileSync(f, "utf8");

test("10 a day for the central Mirror and HealX, 3 in all for every other Mirror and for songs", () => {
  const c = cleanExchange({ openToMembers: true });
  assert.equal(c.freeTaste, true);
  assert.equal(c.openToMembers, false, "the tries stand in place of the open house");
  assert.equal(cleanExchange({ freeTaste: false, openToMembers: true }).openToMembers, true);
  for (const k of ["mirror", "healx"]) assert.deepEqual(tasteRule(k, c), { category: k, daily: true, limit: 10 });
  for (const k of [...ORB_SCOPES.filter((s) => s !== "healx"), "hyperx", "aether-song"]) assert.deepEqual(tasteRule(k, c), { category: k, daily: false, limit: 3 });
});
test("no alias or invented name opens another set of tries", () => {
  assert.equal(tasteCategory("healing"), "healx");
  assert.equal(tasteCategory("quantum"), "particlex");
  assert.equal(tasteCategory("interplanetary"), "interplanetary");
  assert.equal(tasteCategory("interplanetary", true), "mirror", "the central Mirror's everyday name");
  for (const x of ["", null, "made-up", "MIRROR", "constructor"]) assert.equal(tasteCategory(x), "mirror");
});
test("the narrator and the pictures need a plan; older engines count with their Mirror", () => {
  assert.deepEqual(Object.keys(PLAN_ONLY).sort(), ["illustrate", "tts", "visualize"]);
  for (const d of ["invent-sketch", "dream-book/cover"]) assert.match(read(`src/app/api/${d}/route.ts`), /await picturesClosed\(visitor\)/, d);
  assert.equal(engineCategory("dream_book"), "book");
  assert.equal(engineCategory("light_codes"), "aether-song");
  assert.equal(engineCategory("tts"), null);
  assert.match(read("src/lib/server/allowance.ts"), /conf\.freeTaste && \(await withoutPlan\(u!\)\)/, "the voice line too");
});
test("a refused or failed answer gives the try back, and a crowded moment is not announced to everyone", () => {
  assert.match(read("src/lib/server/allowance.ts"), /res\.status >= 400\) await verdict\.release/);
  assert.match(read("src/lib/server/meter.ts"), /finally \{[^}]*if \(!served && taste\?\.ok\) await taste\.release\(\)/);
  for (const d of ["transmission", "mirror-scope"]) assert.equal(read(`src/app/api/${d}/route.ts`).match(/await ctx\.refund\("no_answer"\)/g)?.length, 2, `${d}: a stream that ends without an answer`);
  assert.doesNotMatch(read("src/components/mirror/HouseNotice.tsx"), /MIRROR_BUSY/);
});
test("the words exist in every language", () => {
  for (const l of ["ar", "de", "el", "es", "fr", "hi", "it", "nl", "pt", "ru", "sq", "tr", "zh"]) {
    const d = read(`src/lib/i18n/dicts/${l}.ts`);
    for (const w of [TASTE_SPENT_ONCE, TASTE_SPENT_TODAY, ...Object.values(PLAN_ONLY)]) assert.ok(d.includes(`${JSON.stringify(w)}:`), `${l}: ${w}`);
  }
});
