import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { cleanExchange } from "../../src/lib/server/exchange-rules.ts";
import { rungForTry, spareRungFor } from "../../src/lib/server/model-ladder.ts";
import { isLimitRefusal } from "../../src/lib/sky-fallback.ts";

const read = (f) => readFileSync(f, "utf8");

test("a guest has one free answer a day unless the founder chooses otherwise; 0 closes it", () => {
  assert.equal(cleanExchange({}).guestFirstAnswers, 1);
  assert.equal(cleanExchange({ guestFirstAnswers: 0 }).guestFirstAnswers, 0);
  assert.equal(cleanExchange({ guestFirstAnswers: 999 }).guestFirstAnswers, 20);
});
test("the free answer is the central Mirror's alone, is counted before it is given, and draws no credits", () => {
  const a = read("src/lib/server/allowance.ts");
  assert.match(a, /category === "mirror" && req\.nextUrl\?\.pathname === "\/api\/transmission" && conf\.guestFirstAnswers > 0/);
  assert.ok(a.indexOf("consume(net, category") < a.indexOf("if (first && visitor) firstAnswers.set(req, visitor)"));
  assert.match(a, /if \(guest && conf\.openToMembers\)\s*return \{ ok: false, status: 401/, "counters asleep: a guest signs in");
  const m = read("src/lib/server/meter.ts");
  assert.match(m, /!GUEST_DOORS\.has\(operation\) && !firstAnswer && !taste\)/);
  assert.match(m, /const pausedFree = !!firstAnswer \|\| !!taste \|\|/);
});
test("a spent first sky rests, and a crowded steady rung shares its tries with the spare one", () => {
  assert.ok(isLimitRefusal(new Error('Gemini stream 402: {"message":"Your prepayment credits are depleted."}')));
  assert.equal(isLimitRefusal(new Error("Gemini stream 400: bad request")), false);
  assert.equal(spareRungFor("glm-4.6", "glm-4.5-flash", undefined), "glm-4.7-flash");
  assert.equal(spareRungFor("glm-4.6", "glm-4.5-flash", "off"), undefined);
  assert.equal(spareRungFor("glm-4.7-flash", "glm-4.5-flash", undefined), undefined);
  assert.equal(spareRungFor("glm-4.6", undefined, undefined), undefined);
  assert.deepEqual([0, 1, 2].map((i) => rungForTry(i, "a", "b")), ["b", "a", "b"]);
  assert.equal(rungForTry(0, "a", undefined), "a");
});
test("the hall has a lighter copy of every picture, and page descriptions fit a search result", () => {
  for (const h of ["wide", "square", "tall"]) for (const d of ["", "-dark"]) {
    const f = `public/chamber/hall-${h}${d}`;
    assert.ok(existsSync(`${f}.avif`) && statSync(`${f}.avif`).size < statSync(`${f}.webp`).size, f);
  }
  for (const p of ["akashic", "healx", "hyperx", "quantum", "invent", "manifest", "codex", "mirror-entity"]) {
    const d = /^ {2}description:\s*"([^"]+)"/m.exec(read(`src/app/${p}/page.tsx`))[1];
    assert.ok(d.length <= 160, `${p} ${d.length}`);
  }
});
