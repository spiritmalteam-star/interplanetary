import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  REGIONS, VIEWS, EPISTEMIC, REFERENCE_FRAME, DIMENSIONS, regionOf, countByRegion, systemsIn, relationsOf, searchRows, readyMap, dimensionArt,
} from "../../src/lib/chronoscope/archive.ts";

const ix = JSON.parse(readFileSync("public/chronoscope/index.json", "utf8"));
const assets = JSON.parse(readFileSync("public/chronoscope/assets.json", "utf8"));
const rows = ix.rows;

test("the archive is whole: 3,212 civilizations, every one in exactly one region", () => {
  assert.equal(rows.length, 3212);
  const counts = countByRegion(rows);
  const placed = Object.values(counts).reduce((a, b) => a + b, 0);
  const noDistance = rows.filter((r) => typeof r.d !== "number").length;
  assert.equal(placed + noDistance, rows.length);
  for (const r of REGIONS) assert.ok(counts[r.id] >= 0);
  assert.equal(regionOf(4.37).id, "sol");
  assert.equal(regionOf(20).id, "near");
  assert.equal(regionOf(null), null);
  assert.equal(regionOf(-1), null);
});

test("regions tile the distance line without gaps or overlaps", () => {
  for (let i = 1; i < REGIONS.length; i++) assert.equal(REGIONS[i].min, REGIONS[i - 1].max);
  assert.equal(REGIONS[0].min, 0);
  assert.equal(REGIONS.at(-1).max, Infinity);
});

test("star systems: one entry per star, nearest first, only civilizations that name it", () => {
  const sys = systemsIn(rows, "sol");
  assert.ok(sys.length > 0);
  for (let i = 1; i < sys.length; i++) assert.ok(sys[i].d >= sys[i - 1].d);
  for (const s of sys) for (const c of s.civs) assert.equal(c.s.trim(), s.star);
  assert.deepEqual(systemsIn(rows, "nowhere"), []);
});

test("discovery relations come only from the record's own fields, never include itself, never repeat", () => {
  const rel = relationsOf(rows, "CIV-0001", 3);
  assert.ok(rel.length > 0);
  const me = rows.find((r) => r.i === "CIV-0001");
  const seen = new Set();
  for (const r of rel) {
    assert.notEqual(r.row.i, "CIV-0001");
    assert.ok(!seen.has(r.row.i)); seen.add(r.row.i);
    if (r.kind === "star") assert.equal(r.row.s, me.s);
    if (r.kind === "biochemistry") assert.equal(r.row.b, me.b);
    if (r.kind === "tier") assert.ok(Math.abs(r.row.kn - me.kn) <= 0.05 + 1e-9);
  }
  assert.deepEqual(relationsOf(rows, "CIV-NOPE"), []);
});

test("search is accent- and case-blind and requires every word", () => {
  const hits = searchRows(rows, "apunian hominids");
  assert.ok(hits.some((r) => r.i === "CIV-0001"));
  assert.deepEqual(searchRows(rows, "   "), []);
  assert.deepEqual(searchRows(rows, "zzzqqq-not-a-thing"), []);
  assert.ok(searchRows(rows, "CIV-0001").length >= 1);
});

test("artwork: only finished artwork is ever returned; the rest is pending, never substituted", () => {
  const m = readyMap(assets.ready);
  const finished = new Set(assets.ready.map((a) => a.entityId));
  assert.equal(finished.size, 8);
  for (const a of assets.ready) {
    assert.ok(existsSync(`public/chronoscope/art/${a.file}`), a.file);
  }
  for (const id of finished) for (const d of DIMENSIONS) assert.match(dimensionArt(m, id, d) ?? "", /^\/chronoscope\/art\//);
  const pending = rows.find((r) => !finished.has(r.i));
  for (const d of DIMENSIONS) assert.equal(dimensionArt(m, pending.i, d), null);
});

test("every view has a reference frame, and the three kinds of knowing are named and kept apart", () => {
  assert.equal(VIEWS.length, 6);
  for (const v of VIEWS) {
    assert.ok(REFERENCE_FRAME[v].length >= 1, v);
    for (const f of REFERENCE_FRAME[v]) assert.ok(f.kind === "established" || f.kind === "theoretical", `${v}: the frame never labels anything imagined`);
  }
  assert.deepEqual(Object.keys(EPISTEMIC).sort(), ["established", "imagined", "theoretical"]);
  for (const k of Object.values(EPISTEMIC)) assert.ok(k.label && k.gist);
});
