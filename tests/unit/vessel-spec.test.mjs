import test from "node:test";
import assert from "node:assert/strict";
import { validateSpec, LIMITS } from "../../src/lib/vessel/spec.ts";
import { extractVessel } from "../../src/lib/vessel/spec.ts";

test("rejects unknown kinds and non-objects", () => {
  assert.equal(validateSpec({ kind: "script", code: "alert(1)" }), null);
  assert.equal(validateSpec(null), null);
  assert.equal(validateSpec("x"), null);
});

test("slider is clamped and sanitised", () => {
  const s = validateSpec({ kind: "slider", items: [{ label: "<b>Mass</b>", min: 0, max: 10, value: 99 }] });
  assert.equal(s.items[0].value, 10);
  assert.equal(s.items[0].label, "bMass/b");
  assert.equal(validateSpec({ kind: "slider", items: [{ label: "x", min: 5, max: 5 }] }), null);
  assert.equal(validateSpec({ kind: "slider", items: [{ label: "x", min: 0, max: Infinity }] }), null);
});

test("palette accepts only hex colours", () => {
  const p = validateSpec({ kind: "palette", colors: [{ name: "a", hex: "#ABCDEF" }, { name: "b", hex: "red" }, { name: "c", hex: "url(x)" }] });
  assert.equal(p.colors.length, 1);
  assert.equal(p.colors[0].hex, "#abcdef");
});

test("tree depth and node budget are bounded", () => {
  let n = { label: "leaf" };
  for (let i = 0; i < 20; i++) n = { label: "n" + i, children: [n] };
  const t = validateSpec({ kind: "tree", root: n });
  let d = 0, c = t.root;
  while (c.children) { d++; c = c.children[0]; }
  assert.ok(d <= LIMITS.depth);
});

test("oversize payloads are refused; compare needs two columns", () => {
  assert.equal(validateSpec({ kind: "cards", items: [{ title: "x", body: "y".repeat(40000) }] }), null);
  assert.equal(validateSpec({ kind: "compare", columns: [{ title: "a", rows: ["1"] }] }), null);
});

test("extractVessel lifts blocks, drops bad ones, keeps prose", () => {
  const txt = 'Hello\n```vessel\n{"kind":"actions","items":[{"label":"Go deeper"}]}\n```\nAfter\n```vessel\n{bad json\n```';
  const r = extractVessel(txt);
  assert.equal(r.specs.length, 1);
  assert.equal(r.specs[0].items[0].prompt, "Go deeper");
  assert.ok(!r.text.includes("vessel"));
  assert.ok(r.text.includes("Hello") && r.text.includes("After"));
});

test("unclosed fence while streaming stays untouched", () => {
  const r = extractVessel('Intro\n```vessel\n{"kind":"act');
  assert.equal(r.specs.length, 0);
  assert.ok(r.text.includes("```vessel"));
});

test("per-message cap", () => {
  const b = '```vessel\n{"kind":"actions","items":[{"label":"a"}]}\n```\n';
  assert.equal(extractVessel(b.repeat(9)).specs.length, LIMITS.perMessage);
});

import { stripVesselForDisplay, vesselCatalog, VESSEL_KINDS, specKeyOf } from "../../src/lib/vessel/spec.ts";

test("streaming display never shows protocol text", () => {
  assert.equal(stripVesselForDisplay("Hi\n```vessel\n{\"kind\":\"sl"), "Hi");
  assert.equal(stripVesselForDisplay("Hi\n```ves"), "Hi");
  assert.equal(stripVesselForDisplay("Hi\n```"), "Hi");
  assert.equal(stripVesselForDisplay("Hi `code`"), "Hi `code`");
  assert.equal(stripVesselForDisplay('A\n```vessel\n{"kind":"actions","items":[]}\n```\nB'), "A\n\nB".replace("\n\n", "\n\n"));
  assert.ok(!stripVesselForDisplay("x ```vessel {").includes("vessel"));
});

test("catalog lists exactly the implemented kinds, versioned", () => {
  const c = vesselCatalog();
  assert.equal(c.version, 1);
  assert.deepEqual([...c.kinds], [...VESSEL_KINDS]);
  assert.equal(specKeyOf({ kind: "palette", title: "My Sky!", colors: [] }, 2), "palette-2-MySky");
});
