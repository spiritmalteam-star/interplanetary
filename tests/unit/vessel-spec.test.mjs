import test from "node:test";
import assert from "node:assert/strict";
import {
  validateSpec,
  LIMITS,
  extractVessel,
  elideFormingFence,
  vesselEventLine,
  parseVesselEventLine,
  renderTouchLines,
  VESSEL_KINDS,
  VESSEL_SPEC_VERSION,
} from "../../src/lib/vessel/spec.ts";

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

/* ZAI-38 reconciliation: the owner's directive §4/§9 — no raw protocol
   text is ever visible to the visitor. A fence that opened but never
   closed is refused and lifted at completion; the words stand alone.
   (Previously the unclosed fence stayed visible until it closed.) */
test("unclosed fence at completion is refused, prose kept", () => {
  const r = extractVessel('Intro\n```vessel\n{"kind":"act');
  assert.equal(r.specs.length, 0);
  assert.ok(!r.text.includes("```vessel"));
  assert.ok(r.text.includes("Intro"));
});

test("per-message cap", () => {
  const b = '```vessel\n{"kind":"actions","items":[{"label":"a"}]}\n```\n';
  assert.equal(extractVessel(b.repeat(9)).specs.length, LIMITS.perMessage);
});

/* ---------- the four reconciled instruments (ZAI-38) ---------- */

test("diagram keeps only edges that reference real nodes", () => {
  const d = validateSpec({
    kind: "diagram",
    nodes: [
      { label: "Source", x: 20, y: 30 },
      { label: "Vessel", x: 180, y: 190 },
    ],
    edges: [{ from: "d0", to: "d1", label: "flows" }, { from: "d0", to: "ghost" }, { from: "d1", to: "d1" }],
  });
  assert.equal(d.nodes.length, 2);
  assert.equal(d.nodes[1].x, 100); /* clamped into 0..100 */
  assert.equal(d.edges.length, 1);
  assert.equal(d.edges[0].label, "flows");
  assert.equal(validateSpec({ kind: "diagram", nodes: [{ label: "alone", x: 1, y: 1 }], edges: [] }), null);
});

test("field requires options for choice desks", () => {
  const f = validateSpec({
    kind: "field",
    fields: [
      { label: "Name the vessel", kind: "text" },
      { label: "Its nature", kind: "choice", options: ["watcher", "weaver"] },
      { label: "Broken choice", kind: "choice" },
    ],
  });
  assert.equal(f.fields.length, 2);
  assert.equal(f.fields[0].kind, "text");
  assert.equal(validateSpec({ kind: "field", fields: [] }), null);
});

test("meter clamps the reading into its honest rails", () => {
  const m = validateSpec({ kind: "meter", label: "Coherence", value: 250, max: 100, tone: "alive" });
  assert.equal(m.value, 100);
  assert.equal(m.tone, "alive");
  assert.equal(validateSpec({ kind: "meter", label: "x", value: -5, max: 0 }), null);
  assert.equal(validateSpec({ kind: "meter", label: "x", value: 5, max: 10, tone: "blazing" }).tone, undefined);
});

test("canvas refuses unknown element types and bounds the plate", () => {
  const c = validateSpec({
    kind: "canvas",
    width: 9999,
    height: 400,
    background: "#abc",
    elements: [
      { type: "circle", x: 280, y: 160, r: 40, fill: "#D8B571", opacity: 2 },
      { type: "script", x: 0, y: 0, text: "alert(1)" },
      { type: "text", x: 10, y: 10, text: "<b>pearl</b>" },
    ],
  });
  assert.equal(c.width, LIMITS.canvasSide);
  assert.equal(c.background, "#aabbcc"); /* 3-digit expanded */
  assert.equal(c.elements.length, 2);
  assert.equal(c.elements[0].fill, "#d8b571");
  assert.equal(c.elements[0].opacity, 1);
  assert.equal(c.elements[1].text, "bpearl/b");
});

/* ---------- Z.ai's flat tree folds into the canonical nested root ---------- */

test("flat node list with parent links becomes a nested tree", () => {
  const t = validateSpec({
    kind: "tree",
    nodes: [
      { id: "root", label: "The question" },
      { id: "a", label: "First branch", parent: "root" },
      { id: "b", label: "Second branch", parent: "root" },
      { id: "a1", label: "Deep leaf", parent: "a" },
    ],
  });
  assert.equal(t.root.label, "The question");
  assert.equal(t.root.children.length, 2);
  assert.equal(t.root.children[0].children[0].label, "Deep leaf");
});

/* ---------- Z.ai's refinements ride the canonical shapes ---------- */

test("actions keep their manner; timeline keeps its when", () => {
  const a = validateSpec({ kind: "actions", items: [{ label: "Enter", prompt: "Enter the branch", manner: "explore" }] });
  assert.equal(a.items[0].manner, "explore");
  assert.equal(validateSpec({ kind: "actions", items: [{ label: "x", prompt: "y", manner: "explode" }] }).items[0].manner, undefined);
  const tl = validateSpec({ kind: "timeline", items: [{ label: "Awakening", when: "before" }] });
  assert.equal(tl.items[0].when, "before");
});

/* ---------- the versioned contract ---------- */

test("the contract is versioned and the registry holds twelve kinds", () => {
  assert.equal(VESSEL_SPEC_VERSION, "1.0.0");
  assert.equal(VESSEL_KINDS.length, 12);
  for (const k of VESSEL_KINDS) {
    assert.equal(typeof k, "string");
  }
});

/* ---------- the interaction event contract (owner directive §4) ---------- */

test("event lines round-trip through the parser", () => {
  const ev = { kind: "slider", specId: "vs0", componentId: "s2", action: "change", values: { value: 72, unit: "Hz" } };
  const line = vesselEventLine(ev);
  assert.equal(line, "[vessel::slider vs0] change s2 value=72 unit=Hz");
  const back = parseVesselEventLine(line);
  assert.equal(back.kind, "slider");
  assert.equal(back.specId, "vs0");
  assert.equal(back.componentId, "s2");
  assert.equal(back.action, "change");
  assert.equal(back.values.value, 72);
  assert.equal(back.values.unit, "Hz");
});

test("event lines are bounded and sanitised", () => {
  const hostile = vesselEventLine({
    kind: "cards", specId: "vs1", componentId: "c0", action: "select",
    values: { choice: "x".repeat(500), evil: "a\nb]c" },
  });
  assert.ok(hostile.length < 800);
  assert.ok(!hostile.includes("\n"));
  assert.equal(parseVesselEventLine("[vessel::script vs0] run code=alert(1)"), null);
  assert.equal(parseVesselEventLine("[vessel::slider vs0] change value=abc").values.value, "abc");
  assert.equal(parseVesselEventLine("[vessel::slider vs0] change value=true").values.value, true);
});

test("drained touches dress as the lines that ride the message", () => {
  const lines = renderTouchLines([
    { kind: "slider", specId: "vs0", componentId: "s0", action: "change", values: { value: 40 } },
    { kind: "cards", specId: "vs1", componentId: "c1", action: "select", values: { choice: "amber" } },
    { kind: "hack", specId: "vs2", componentId: "", action: "act", values: {} },
  ]);
  assert.equal(lines.split("\n").length, 2);
  assert.ok(lines.startsWith("[vessel::slider vs0] change s0 value=40"));
});

/* ---------- the streaming display law (owner directive §4) ---------- */

test("elideFormingFence hides a fence still forming, keeps closed ones", () => {
  assert.equal(elideFormingFence("Words before"), "Words before");
  assert.equal(elideFormingFence('Words\n```vessel\n{"kind":"act'), "Words");
  assert.equal(elideFormingFence("Words\n```v"), "Words");
  assert.equal(elideFormingFence("Words\n```vessel"), "Words");
  const closed = 'Words\n```vessel\n{"kind":"meter","label":"x","value":1,"max":2}\n```\nAfter';
  assert.equal(elideFormingFence(closed), closed);
  /* a non-vessel code fence is never touched */
  const code = "Words\n```js\nconst a = 1;";
  assert.equal(elideFormingFence(code), code);
});

test("an instrument written in brackets, in tags or bare is lifted like a fence, whole or still forming", () => {
  const json = '{"kind":"actions","items":[{"id":"a1","label":"Bring what you carry","prompt":"Tell me what is in your heart right now","manner":"explore"}]}';
  for (const block of [`[vessel]\n${json}\n[/vessel]`, `<vessel>${json}</vessel>`, `[vessel] ${json} [/vessel]`, json, "```vessel\n" + json + "\n```"]) {
    const full = `I reflect it back to you, whole and real.\n\n${block}`;
    const r = extractVessel(elideFormingFence(full));
    assert.equal(r.text, "I reflect it back to you, whole and real.", block);
    assert.equal(r.specs.length, 1, block);
    for (let i = full.indexOf("\n\n") + 2; i <= full.length; i++) {
      const shown = extractVessel(elideFormingFence(full.slice(0, i))).text.replace(/`+$/, "").trim();
      assert.equal(shown, "I reflect it back to you, whole and real.", full.slice(-30, i));
    }
  }
  const plain = "A list [one] and <two>, and [vessel::slider vs0] stays.";
  assert.equal(extractVessel(elideFormingFence(plain)).text, plain);
});
