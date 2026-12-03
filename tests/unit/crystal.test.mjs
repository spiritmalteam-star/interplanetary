import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { V2_ART, artForScope, artSlotFor, stableSuggestionId, columnsFor, AVATAR, movingFacets, smoothVoice, parsePrefs, resolveView } from "../../src/lib/mirror/crystal.ts";

const pub = (u) => "public" + u;

test("every registered V2 art file exists on disk (no empty slots)", () => {
  for (const [k, a] of Object.entries(V2_ART)) {
    assert.ok(existsSync(pub(`/mirror-fragments/v2/webp/${a.core}`)), k);
    assert.equal(a.shards.length, 3, k);
    for (const s of a.shards) assert.ok(existsSync(pub(`/mirror-fragments/v2/webp/${s}`)), s);
  }
});
test("every scope resolves to art that exists — V2 where supplied, V1 otherwise", () => {
  for (const s of ["interplanetary","healing","manifest","particlex","invent","evolvemed","mirroros","artx","quantum","hyperx","akashic","dreambook","lightcodes","unknown-scope"]) {
    const a = artForScope(s);
    assert.ok(existsSync(pub(a.core)), `${s} -> ${a.core}`);
    for (const sh of a.shards) assert.ok(existsSync(pub(sh)), sh);
  }
  assert.equal(artForScope("artx").v2, false);
  assert.equal(artForScope("quantum").v2, true);
});
test("suggestion id is stable per scope+question and independent of rank/translation", () => {
  const a = stableSuggestionId("invent", "How might a tide drive a lamp?");
  assert.equal(a, stableSuggestionId("invent", "How might a tide drive a lamp?"));
  assert.notEqual(a, stableSuggestionId("manifest", "How might a tide drive a lamp?"));
  const art = artForScope("invent");
  assert.equal(artSlotFor(a, art), artSlotFor(a, art));
  assert.equal(artSlotFor("x", artForScope("artx")), artForScope("artx").core);
});
test("grid columns: phone 2, tablet 3, desktop 4", () => {
  assert.equal(columnsFor(320), 2); assert.equal(columnsFor(768), 3); assert.equal(columnsFor(1440), 4);
});
test("avatar: 72 pieces, assets exist, only outer facets move, phones bounded", () => {
  assert.equal(AVATAR.pieces.length, 72);
  assert.ok(existsSync(pub(AVATAR.base.replace("/live/", "/live/"))));
  for (const p of AVATAR.pieces) assert.ok(existsSync(pub(`/mirror-fragments/v2/live/face-${p[0]}.webp`)), p[0]);
  const m = movingFacets(10);
  assert.equal(m.length, 10);
  assert.equal(new Set(m.map((x) => x.id)).size, 10);
  assert.equal(movingFacets(0).length, 0);
  assert.ok(movingFacets(999).length <= 40);
  for (const f of movingFacets(12)) assert.ok(Math.abs(f.dx) <= 3 && Math.abs(f.dy) <= 3);
});
test("voice smoothing clamps 0..1, attacks fast, releases slowly", () => {
  assert.equal(smoothVoice(0, -5), 0);
  assert.ok(smoothVoice(0, 9) <= 1);
  const up = smoothVoice(0, 0.2) - 0;
  const down = 0.8 - smoothVoice(0.8, 0);
  assert.ok(up > down);
});
test("view prefs: global default crystal, scope override wins, junk ignored", () => {
  assert.equal(parsePrefs(null).global, "crystal");
  assert.equal(parsePrefs("{bad").global, "crystal");
  const p = parsePrefs(JSON.stringify({ global: "normal", scopes: { invent: "crystal", x: "weird" } }));
  assert.equal(resolveView(p, "invent"), "crystal");
  assert.equal(resolveView(p, "manifest"), "normal");
  assert.equal(p.scopes.x, undefined);
});
