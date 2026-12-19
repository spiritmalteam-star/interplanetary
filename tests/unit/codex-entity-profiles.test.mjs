import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  ART_VIEWS, ENTITY_ART_VIEWS, ART_VIEW_LABELS, activeArtView, artViews, cardArtUrl,
} from "../../src/lib/codex/codex-data.ts";

const records = JSON.parse(readFileSync(new URL("../../src/lib/data/idm-archive.json", import.meta.url), "utf8"));
const entity = (id) => ({ kind: "entity", id, name: id, epithet: "", hue: 0 });
const civ = { kind: "civ", id: "CIV-0001", name: "Apunian", epithet: "", hue: 0,
  art: { being: "CIV-0001-being-v001.webp", world: "CIV-0001-world-v001.webp" } };

test("kind-specific views preserve civilisation labels and use the original four entity roles", () => {
  assert.deepEqual(artViews("civ"), ART_VIEWS);
  assert.deepEqual(artViews("entity"), ENTITY_ART_VIEWS);
  assert.deepEqual(ENTITY_ART_VIEWS.map((view) => ART_VIEW_LABELS[view]), ["Appearance", "Locus", "Geometry", "Encounters"]);
  assert.equal(activeArtView("entity", "technology"), "subject");
  assert.equal(activeArtView("civ", "geometry"), "being");
  assert.equal(activeArtView("entity", "encounter"), "encounter");
});

test("original civilisation paths, optional art fallback and missing art stay intact", () => {
  assert.equal(cardArtUrl(civ, "world"), "/chronoscope/art/CIV-0001-world-v001.webp");
  assert.equal(cardArtUrl(civ, "life"), "/chronoscope/art/CIV-0001-being-v001.webp");
  assert.equal(cardArtUrl(civ, "subject"), "/chronoscope/art/CIV-0001-being-v001.webp");
  assert.equal(cardArtUrl({ ...civ, art: undefined }, "being"), null);
  assert.equal(cardArtUrl(entity("../private"), "subject"), null);
});

test("canonical entity records have content and four distinct, correctly scoped URLs", () => {
  assert.equal(records.length, 80);
  const ids = new Set(), paths = new Set();
  for (const r of records) {
    assert.ok(!ids.has(r.id), r.id);
    ids.add(r.id);
    for (const field of ["name", "categoryLabel", "classification", "dimensionality", "resonanceSubstrate", "phenomenologicalLocus", "communicationMode", "ontologicalStability", "summary", "phenomenologyAndEncounters", "hyperGeometricAnatomy", "cognitiveImpactAndMessages", "pullQuote", "quoteSource"]) {
      assert.ok(typeof r[field] === "string" && r[field].trim(), `${r.id}: ${field}`);
    }
    for (const role of ENTITY_ART_VIEWS) {
      const url = cardArtUrl(entity(r.id), role);
      assert.equal(url, `/idm-archive/${r.id}/${role}.jpg`);
      assert.ok(!paths.has(url), url);
      paths.add(url);
    }
  }
  assert.equal(paths.size, 320);
});

test("all 320 original JPEG assets are present and byte-distinct", () => {
  const hashes = new Set();
  const publicRoot = new URL("../../public/", import.meta.url);
  for (const r of records) {
    for (const role of ENTITY_ART_VIEWS) {
      const path = cardArtUrl(entity(r.id), role);
      const bytes = readFileSync(new URL(path.slice(1), publicRoot));
      assert.ok(bytes.length > 1024 && bytes[0] === 0xff && bytes[1] === 0xd8, path);
      const hash = createHash("sha256").update(bytes).digest("hex");
      assert.ok(!hashes.has(hash), `Duplicate art: ${path}`);
      hashes.add(hash);
    }
  }
  assert.equal(hashes.size, 320);
});
