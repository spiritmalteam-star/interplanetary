import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateManifest, cleanNarration, MAX_EXPANDED } from "../../src/lib/timelines/manifest.ts";
import { compileManifest, groundAt, blocked, walkAt, COMPILER_VERSION } from "../../src/lib/timelines/compiler.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const sample = (f) => JSON.parse(read(`src/lib/timelines/samples/${f}.json`));
const HARBOR = sample("01_lost_harbor"), SANCT = sample("02_sanctuary_of_echoes"), FUT = sample("03_city_possible_futures");
const clone = (o) => JSON.parse(JSON.stringify(o));
const collect = (c, max = Infinity) => {
  const out = [];
  const sink = { push: (...a) => { if (out.length < max) out.push(a); } };
  for (const l of c.layers) l.build(sink);
  return out;
};

test("the kit's three sample manifests pass the gate (same counts as the kit's own validator)", () => {
  assert.equal(validateManifest(HARBOR).expanded, 31);
  assert.equal(validateManifest(SANCT).expanded, 29);
  assert.equal(validateManifest(FUT).expanded, 17);
});

test("the gate refuses what a manifest must never carry", () => {
  const bad = (mut, re) => {
    const m = clone(HARBOR);
    mut(m);
    const r = validateManifest(m);
    assert.equal(r.ok, false, `should refuse: ${re}`);
    assert.ok(r.errors.some((e) => re.test(e)), `expected ${re} in ${r.errors.join(" | ")}`);
  };
  bad((m) => { m.script = "alert(1)"; }, /unknown field "script"/);
  bad((m) => { m.objects[0].shader = "void main(){}"; }, /unknown field "shader"/);
  bad((m) => { m.objects[0].kind = "javascript"; }, /not a generator this engine has/);
  bad((m) => { m.objects[1].id = m.objects[0].id; }, /used twice/);
  bad((m) => { m.objects[2].repeat.count = 1000; }, /repeat\.count/);
  bad((m) => { m.objects[0].position[0] = Infinity; }, /finite/);
  bad((m) => { m.objects[0].size[0] = -5; }, /between/);
  bad((m) => { m.hotspots[0].objectId = "nowhere"; }, /no object "nowhere"/);
  bad((m) => { m.tracks[0].objectId = "ghost"; }, /no object "ghost"/);
  bad((m) => { m.title = "<img src=x onerror=alert(1)>"; }, /markup, a link/);
  bad((m) => { m.context = "see https://evil.example/x.js"; }, /markup, a link/);
  bad((m) => { delete m.tracks[0].path; }, /a walk needs a path/);
  bad((m) => { m.tracks[1].end = -1; }, /end|between/);
  bad((m) => { m.objects = Array.from({ length: 20 }, (_, i) => ({ ...clone(HARBOR.objects[2]), id: `a${i}`, repeat: { count: 24, step: [0, 0, 4] } })); m.tracks = []; m.hotspots = []; }, new RegExp(`at most ${MAX_EXPANDED}`));
  assert.deepEqual(cleanNarration([{ at: 999, text: "<b>hi</b>" }, { at: 1, text: "" }], 60), [{ at: 58, text: "b hi /b" }]);
});

test("the compiler is deterministic, and the seed varies only what it should", () => {
  const m = validateManifest(HARBOR).manifest;
  const a = collect(compileManifest(m, { budget: 200000 }), 5000);
  const b = collect(compileManifest(m, { budget: 200000 }), 5000);
  assert.deepEqual(a, b, "the same manifest, seed and compiler version raise the same world");
  const c = collect(compileManifest({ ...m, seed: m.seed + 1 }, { budget: 200000 }), 5000);
  assert.notDeepEqual(a, c);
  assert.match(COMPILER_VERSION, /^lm-/);
});

test("every surfel is finite, oriented and within the device budget", () => {
  for (const s of [HARBOR, SANCT, FUT]) {
    const m = validateManifest(s).manifest;
    for (const budget of [650000, 200000]) {
      const all = collect(compileManifest(m, { budget }));
      assert.ok(all.length > 50000, `${m.title}: a real density of matter (${all.length})`);
      assert.ok(all.length < budget * 1.5, `${m.title}: ${all.length} within about ${budget}`);
      for (let i = 0; i < all.length; i += 97) {
        const p = all[i];
        assert.ok(p.every(Number.isFinite));
        const q = Math.hypot(p[6], p[7], p[8], p[9]);
        assert.ok(Math.abs(q - 1) < 1e-3, "quaternions are unit length");
        assert.ok(p[3] > 0 && p[4] > 0 && p[5] > 0, "positive scales");
        assert.ok(p[10] >= 0 && p[10] <= 1, "opacity 0..1");
      }
    }
  }
});

test("the three requests produce distinct topology, not palette swaps", () => {
  const kinds = (s) => new Set(s.objects.map((o) => o.kind));
  const H = kinds(HARBOR), S = kinds(SANCT), F = kinds(FUT);
  assert.ok(H.has("water") && H.has("vessel") && H.has("archway") && !H.has("vault"));
  assert.ok(S.has("vault") && !S.has("water") && !S.has("tower"));
  assert.ok(F.has("tower") && F.has("bridge") && F.has("garden") && !F.has("archway"));
});

test("walking: the spawn stands on ground, walls block, water is never walked on, bridges lift you", () => {
  const h = compileManifest(validateManifest(HARBOR).manifest, { budget: 200000 });
  const g = groundAt(h, 0, 2, 0);
  assert.notEqual(g, null);
  assert.equal(blocked(h, 0, 2, g), false);
  assert.equal(blocked(h, -5, -12, 0), true, "the facade is solid");
  assert.equal(groundAt(h, 11, 0, 0), null, "the sea is not a floor");
  const f = compileManifest(validateManifest(FUT).manifest, { budget: 200000 });
  const onBridge = groundAt(f, 0, -11, 1.2);
  assert.ok(onBridge !== null && onBridge > 1, `the bridge deck carries the visitor (${onBridge})`);
  const s = compileManifest(validateManifest(SANCT).manifest, { budget: 200000 });
  assert.equal(blocked(s, -4, -14, 0), true, "a pillar is solid");
  assert.equal(blocked(s, 0, 0, 0), false, "the nave is open");
});

test("time is a pure function of t: scrubbing back rebuilds the same state; walking follows the path", () => {
  const walk = HARBOR.tracks.find((t) => t.effect === "walk");
  const at5 = walkAt(walk, 5);
  walkAt(walk, 20);
  assert.deepEqual(walkAt(walk, 5), at5);
  assert.deepEqual([walkAt(walk, 0).x, walkAt(walk, 0).z], [1, 3]);
  assert.ok(Math.abs(walkAt(walk, 30).z - -9) < 0.01, "halfway along the out-and-back path");
});

test("the engine is loaded only on entry, calls nothing while walking, and releases everything on leaving", () => {
  const engine = read("src/lib/timelines/engine.ts");
  assert.doesNotMatch(engine, /fetch\(/, "camera, time and replay never call a provider");
  for (const l of ["keydown", "keyup", "pointerdown", "pointermove", "pointerup", "pointercancel", "webglcontextlost"]) assert.match(engine, new RegExp(`removeEventListener\\("${l}"`));
  assert.match(engine, /renderer\.forceContextLoss\(\)/);
  assert.match(engine, /m\.dispose\(\)/);
  const ui = read("src/components/mirror/timelines/LivingTimeline.tsx");
  assert.match(ui, /await import\("@\/lib\/timelines\/engine"\)/, "the renderer loads on entry");
  assert.match(ui, /const \[voiceOn, setVoiceOn\] = useState\(false\)/, "narration never starts by itself");
  assert.match(read("src/components/mirror/timelines/MemoryDoor.tsx"), /dynamic\(\(\) => import\("\.\/LivingTimeline"\)/);
  const chamber = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(chamber, /scope === "akashic" && !loading && !liveOn && <MemoryDoor lang=\{lang\} \/>/, "only in Akashic, only on the visitor's action");
});

test("the switch: off on the live site unless set; previews on", async () => {
  const { timelinesMode } = await import("../../src/lib/server/timelines-flag.ts").catch(() => ({ timelinesMode: null }));
  const src = read("src/lib/server/timelines-flag.ts");
  assert.match(src, /return env\.VERCEL_ENV === "production" \? "off" : "on";/);
  if (timelinesMode) {
    assert.equal(timelinesMode({ VERCEL_ENV: "production" }), "off");
    assert.equal(timelinesMode({ VERCEL_ENV: "preview" }), "on");
    assert.equal(timelinesMode({ VERCEL_ENV: "production", LIVING_TIMELINES: "founder" }), "founder");
    assert.equal(timelinesMode({ VERCEL_ENV: "production", LIVING_TIMELINES: "members" }), "members");
  }
});

test("the composer asks the light rung for a short story plan, within a time limit, stages it and checks it — no charge", () => {
  const r = read("src/app/api/timelines/compose/route.ts");
  assert.match(r, /tier: "lite"/, "the fast rung (the slow one ran past the 60 s limit on the live site)");
  assert.match(r, /PATIENCE_MS = \d\d_000/);
  assert.match(r, /new AbortController\(\)/);
  assert.match(r, /cleanPlan\(/);
  assert.match(r, /stageSafely\(plan/);
  assert.match(r, /validateManifest\(manifest\)/);
  assert.match(r, /simplified\(context\)/, "a late or broken answer offers a labelled simplified preview, never a disguised one");
  assert.doesNotMatch(r, /spendWalletCredits|meterRoute/, "no new charge in the prototype");
});

test("the director stages any plan the gate accepts, with walkable arrival, in every setting", async () => {
  const { directScene, cleanPlan, seedOf, SETTINGS, ERAS, TIMES, LANDMARKS, ACTIVITIES } = await import("../../src/lib/timelines/director.ts");
  const pick = (a, i) => a[i % a.length];
  let n = 0;
  for (const [si, setting] of SETTINGS.entries()) {
    for (let k = 0; k < 6; k++) {
      const i = si * 7 + k * 3;
      const plan = cleanPlan({
        title: "T", setting, era: pick(ERAS, i), time: pick(TIMES, i + 1), classification: "symbolic-imagined",
        landmarks: Array.from({ length: 1 + (k % 5) }, (_, j) => ({ type: pick(LANDMARKS, i + j * 5), label: "L", question: "Q?" })),
        people: Array.from({ length: k % 4 }, (_, j) => ({ role: "p", count: 1 + ((i + j) % 14), activity: pick(ACTIVITIES, i + j), near: 0 })),
        narration: [{ at: 1, text: "x" }],
      });
      const { manifest } = directScene(plan, seedOf(setting + k));
      const v = validateManifest(manifest);
      assert.ok(v.ok, `${setting}/${k}: ${v.ok ? "" : v.errors.slice(0, 3).join("; ")}`);
      const c = compileManifest(v.manifest, { budget: 200_000 });
      assert.notEqual(groundAt(c, manifest.spawn[0], manifest.spawn[2], manifest.spawn[1] - 1.65), null, `${setting}/${k}: the visitor has ground at arrival`);
      n++;
    }
  }
  assert.equal(n, 72);
});

test("different stories raise different places; a river is crossed by its bridge, never walked on", async () => {
  const { directScene, cleanPlan, seedOf } = await import("../../src/lib/timelines/director.ts");
  const stage = (raw) => directScene(cleanPlan(raw), seedOf(JSON.stringify(raw))).manifest;
  const egypt = stage({ setting: "desert", era: "ancient", time: "night", landmarks: [{ type: "pyramid", label: "P" }], people: [{ role: "priests", count: 6, activity: "praying" }] });
  const grove = stage({ setting: "forest", era: "tribal", time: "dusk", landmarks: [{ type: "stone-circle", label: "S" }, { type: "fire", label: "F" }], people: [{ role: "druids", count: 6, activity: "seated", near: 1 }] });
  const kinds = (m) => new Set(m.objects.map((o) => o.kind));
  assert.ok(kinds(egypt).has("pyramid") && kinds(egypt).has("moon") && kinds(egypt).has("terrain"));
  assert.ok(kinds(grove).has("tree") && kinds(grove).has("fire") && !kinds(grove).has("pyramid"));
  assert.notEqual(egypt.style.background, grove.style.background, "night and dusk skies differ");
  assert.ok(egypt.objects.filter((o) => o.kind === "figure").every((o) => o.size[2] >= 2), "praying figures kneel or raise their arms");
  assert.ok(grove.objects.filter((o) => o.kind === "figure").every((o) => o.size[2] === 1), "druids sit around the fire");
  const river = stage({ setting: "river", era: "medieval", time: "day", landmarks: [{ type: "houses", label: "V" }] });
  const bridge = river.objects.find((o) => o.kind === "bridge");
  assert.ok(bridge, "a river always has its crossing");
  const c = compileManifest(validateManifest(river).manifest, { budget: 200_000 });
  assert.equal(groundAt(c, bridge.position[0] + 20, -9, 0), null, "the river itself is not ground");
  assert.notEqual(groundAt(c, bridge.position[0], -9, 0.3), null, "the bridge is");
});

test("without the Mirror, the conversation's own words still choose the place", async () => {
  const { planFromWords } = await import("../../src/lib/timelines/director.ts");
  assert.equal(planFromWords("Tell me about the pyramids of Egypt and the priests at night").setting, "desert");
  assert.equal(planFromWords("the druids met in the forest at the stone circle").setting, "forest");
  assert.equal(planFromWords("a monastery high in the Himalaya mountains").setting, "mountains");
  assert.equal(planFromWords("beings of light in the Pleiades star temple").setting, "cosmic");
  const p = planFromWords("the pyramids of Egypt at night with priests praying");
  assert.equal(p.landmarks[0].type, "pyramid");
  assert.equal(p.time, "night");
  assert.equal(p.people[0].activity, "praying");
});

test("the Memory door warms the renderer while the visitor reads, and falls back to the words in the browser", () => {
  const d = read("src/components/mirror/timelines/MemoryDoor.tsx");
  assert.match(d, /requestIdleCallback/);
  assert.match(d, /import\("@\/lib\/timelines\/engine"\)/);
  assert.match(d, /planFromWords\(context/);
  assert.match(d, /AbortController/);
});


/* ---------------- the alphabet: the Mirror as architect ---------------- */

const unitQuats = (rows) => rows.every((a) => a.every(Number.isFinite) && Math.abs(Math.hypot(a[6], a[7], a[8], a[9]) - 1) < 1e-3);

test("every letter of the alphabet draws finite, oriented surfels — upright, tilted and rolled", async () => {
  const { SHAPES, PATTERNS } = await import("../../src/lib/timelines/manifest.ts");
  const parts = SHAPES.filter((x) => !["lathe", "sweep", "extrude"].includes(x)).map((shape, i) => ({ shape, at: [i * 3 - 18, 1, 0], size: [2, 3, 1.5], rot: [i * 30, (i % 3) * 25 - 25, (i % 4) * 20], material: i % 2 ? "crystal" : "light", color: "#A8ECFF", pattern: PATTERNS[i % PATTERNS.length], glow: 0.5, sides: i % 3 ? 6 : 0, taper: 0.6 }));
  const m = { ...clone(HARBOR), version: "0.2", forms: [{ id: "all", parts }], objects: [...clone(HARBOR).objects, { id: "abc", kind: "form", form: "all", position: [0, 0, -6], size: [1, 1, 1], yawDeg: 33, material: "pearl", detail: 3 }] };
  const v = validateManifest(m);
  assert.ok(v.ok, v.ok ? "" : v.errors.join("; "));
  const c = compileManifest(v.manifest, { budget: 400_000 });
  const layer = c.layers.find((l) => l.id === "abc");
  const out = [];
  layer.build({ push: (...a) => out.push(a) });
  assert.ok(out.length > 2000, `drew ${out.length}`);
  assert.ok(unitQuats(out), "finite surfels with unit rotations");
});

test("the gate holds the alphabet to its letters: unknown shapes, fields, colours and oversize designs are refused", () => {
  const base = { ...clone(HARBOR), version: "0.2" };
  const place = (form) => [...base.objects, { id: "x", kind: "form", form, position: [0, 0, 0], size: [1, 1, 1], yawDeg: 0, material: "pearl", detail: 3 }];
  const bad = (forms, objects = place("f")) => validateManifest({ ...base, forms, objects });
  assert.equal(bad([{ id: "f", parts: [{ shape: "teapot", at: [0, 0, 0], size: [1, 1, 1] }] }]).ok, false);
  assert.equal(bad([{ id: "f", parts: [{ shape: "block", at: [0, 0, 0], size: [1, 1, 1], script: "alert(1)" }] }]).ok, false);
  assert.equal(bad([{ id: "f", parts: [{ shape: "block", at: [0, 0, 0], size: [1, 1, 1], color: "red" }] }]).ok, false);
  assert.equal(bad([{ id: "f", parts: Array.from({ length: 25 }, () => ({ shape: "block", at: [0, 0, 0], size: [1, 1, 1] })) }]).ok, false);
  assert.equal(bad([{ id: "f", parts: [{ shape: "block", at: [0, 0, 0], size: [1, 1, 1] }] }], place("missing")).ok, false, "a placement must name a real form");
  const many = Array.from({ length: 16 }, () => ({ shape: "block", at: [0, 0, 0], size: [1, 1, 1] }));
  const objs = [...base.objects, ...Array.from({ length: 4 }, (_, i) => ({ id: `r${i}`, kind: "form", form: "f", position: [0, 0, 0], size: [1, 1, 1], yawDeg: 0, material: "pearl", detail: 3, arrange: { pattern: "grid", count: 48, spacing: 2 } }))];
  assert.equal(bad([{ id: "f", parts: many }], objs).ok, false, "at most MAX_PARTS parts drawn");
  assert.equal(validateManifest({ ...clone(HARBOR), forms: [] }).ok, false, "0.1 manifests stay exactly the kit's");
});

test("the Mirror's own world stages whole: its forms, ground, sky and beings; isles float, level panels carry walkers", async () => {
  const { cleanPlan, stageSafely, seedOf } = await import("../../src/lib/timelines/director.ts");
  const { ARCHITECT } = await import("../../qa/living-memory/stories/architect.mjs");
  for (const [name, raw] of Object.entries(ARCHITECT)) {
    const plan = cleanPlan(raw);
    assert.equal(plan.forms.length, raw.forms.length, `${name}: every form kept`);
    const st = stageSafely(plan, seedOf(name));
    assert.ok(st && st.dropped.length === 0, `${name}: nothing dropped (${st?.errors})`);
    assert.ok(st.manifest.sky && st.manifest.objects.some((o) => o.kind === "form" && o.arrange), `${name}: sky and arranged forms`);
    assert.ok(st.manifest.objects.some((o) => o.kind === "being"), `${name}: beings`);
    const c = compileManifest(st.manifest, { budget: 200_000 });
    assert.notEqual(groundAt(c, st.manifest.spawn[0], st.manifest.spawn[2], st.manifest.spawn[1] - 1.65), null);
  }
  // a broken form is left out alone, the world still stands
  const raw = clone(ARCHITECT.vaeltar);
  raw.forms.push({ id: "broken", parts: [{ shape: "teapot" }] });
  raw.landmarks.push({ form: "broken", label: "B" });
  const plan = cleanPlan(raw);
  assert.equal(plan.forms.length, 4);
  assert.ok(!plan.landmarks.some((l) => l.place?.form === "broken"));
  // a level panel high up is ground; the air beside it is not
  const m = { ...clone(HARBOR), version: "0.2", forms: [{ id: "deck", parts: [{ shape: "plane", at: [0, 0, 0], size: [6, 0.3, 6] }] }], objects: [...clone(HARBOR).objects, { id: "d", kind: "form", form: "deck", position: [40, 8, 40], size: [1, 1, 1], yawDeg: 0, material: "pearl", detail: 3 }] };
  const c = compileManifest(validateManifest(m).manifest, { budget: 200_000 });
  assert.equal(groundAt(c, 40, 40, 8), 8);
  assert.equal(groundAt(c, 47, 40, 8), null);
});

test("the engine carries the Mirror's motions (float, spin, pulse) and leaves the sky unhazed", () => {
  const e = read("src/lib/timelines/engine.ts");
  for (const k of ["floatK", "spinK", "pulseK", "hazeK"]) assert.match(e, new RegExp(k));
});

/* ---------------- Living Reality V4: honesty, richer letters, the safe adapter ---------------- */

test("origin is honest: a failure is said, the simplified preview is labelled and opt-in, nothing unknown becomes a temple", async () => {
  const r = read("src/app/api/timelines/compose/route.ts");
  assert.match(r, /status: "failed"/);
  assert.match(r, /origin: "simplified"/);
  assert.doesNotMatch(r, /origin: "composed", manifest: v\.manifest/, "the words' fallback is never labelled as composed");
  assert.match(r, /signal: ctl\.signal/, "the deadline stops the upstream call");
  assert.match(read("src/lib/zai-client.ts"), /AbortSignal\.any\(\[AbortSignal\.timeout\(CLOUD_TIMEOUT_MS\), params\.signal\]\)/);
  const d = read("src/components/mirror/timelines/MemoryDoor.tsx");
  assert.match(d, /Open a simplified preview/);
  assert.doesNotMatch(d, /SAMPLE_SCENES\.harbor, note: t\("The Mirror could not compose/, "no automatic stock scene");
  const { cleanPlan } = await import("../../src/lib/timelines/director.ts");
  const p = cleanPlan({ setting: "plains", landmarks: [{ type: "space-elevator", label: "The Elevator" }, { type: "fire", label: "F" }] });
  assert.deepEqual(p.landmarks.map((l) => l.type), ["fire"]);
  assert.deepEqual(p.unsupported, ["space-elevator"]);
  assert.equal(cleanPlan({ landmarks: [{ type: "warp-gate", label: "G" }] }), null, "nothing buildable: an honest failure, not a temple");
});

test("the richer letters — lathe, sweep, extrude with true openings — draw finite surfels; doorways stay walkable", () => {
  const parts = [
    { shape: "lathe", at: [0, 0, 0], size: [1, 2, 1], profile: [[0.1, 0], [0.4, 0.2], [0.25, 1], [0.45, 1.6], [0.05, 2]], material: "stone", pattern: "flutes" },
    { shape: "sweep", at: [3, 0, 0], size: [0.5, 4, 0.5], path: [[0, 0, 0], [0.6, 1.5, 0.2], [-0.4, 3, 0.6], [0.2, 4, 1]], profile: [[0.3, 0], [0, 0.3], [-0.3, 0], [0, -0.3]], taper: 0.4, material: "wood" },
    { shape: "extrude", at: [-4, 0, 0], size: [4, 5, 0.4], profile: [[-2, 0], [2, 0], [2, 3.5], [0, 5], [-2, 3.5]], openings: [{ x: 0, y: 0, w: 1.2, h: 2.4, arch: true }], material: "stone", pattern: "courses" },
    { shape: "block", at: [0, 0, 6], size: [8, 6, 0.5], openings: [{ x: 0, y: 0, w: 1.6, h: 2.6, arch: false }, { x: 2.5, y: 3, w: 1, h: 1.3, arch: true }], material: "stone" },
  ];
  const m = { ...clone(HARBOR), version: "0.2", forms: [{ id: "rich", parts }], objects: [...clone(HARBOR).objects, { id: "rich", kind: "form", form: "rich", position: [0, 0, -30], size: [1, 1, 1], yawDeg: 0, material: "pearl", detail: 4 }] };
  const v = validateManifest(m);
  assert.ok(v.ok, v.ok ? "" : v.errors.join("; "));
  const c = compileManifest(v.manifest, { budget: 400_000 });
  const out = [];
  c.layers.find((l) => l.id === "rich").build({ push: (...a) => out.push(a) });
  assert.ok(out.length > 3000 && unitQuats(out));
  // the door of the wall (x 0, z -24) is open; the wall beside it is solid
  assert.equal(blocked(c, 0, -24, 0), false, "walk through the doorway");
  assert.equal(blocked(c, 2, -24, 0), true, "the wall beside it blocks");
  // nothing silly is accepted: a lathe whose heights fall, a sweep with a repeated point, an outline with no area, openings on a sphere
  const bad = (pt) => validateManifest({ ...m, forms: [{ id: "rich", parts: [pt] }] }).ok;
  assert.equal(bad({ shape: "lathe", at: [0, 0, 0], size: [1, 1, 1], profile: [[0.2, 1], [0.3, 0]] }), false);
  assert.equal(bad({ shape: "sweep", at: [0, 0, 0], size: [1, 1, 1], path: [[0, 0, 0], [0, 0, 0]] }), false);
  assert.equal(bad({ shape: "extrude", at: [0, 0, 0], size: [1, 1, 1], profile: [[0, 0], [1, 0], [2, 0]] }), false);
  assert.equal(bad({ shape: "sphere", at: [0, 0, 0], size: [1, 1, 1], openings: [{ x: 0, y: 0, w: 1, h: 1 }] }), false);
});

test("the V4 adapter lowers the kit's three QA worlds strictly, and refuses what it cannot build honestly", async () => {
  const { adaptWorldV4 } = await import("../../src/lib/timelines/v4/adapter.ts");
  const fx = (f) => JSON.parse(read(`qa/living-memory/v4/fixtures/${f}.json`));
  for (const f of ["01_lantern_street", "02_woven_forest", "03_ceramic_future"]) {
    const r = adaptWorldV4(fx(f));
    assert.ok(r.ok, `${f}: ${r.ok ? "" : r.errors.join("; ")}`);
    assert.equal(r.scene.origin, "sample", "a QA fixture is labelled, never presented as composed");
    const c = compileManifest(r.scene.manifest, { budget: 400_000 });
    assert.notEqual(groundAt(c, r.scene.manifest.spawn[0], r.scene.manifest.spawn[2], r.scene.manifest.spawn[1] - 1.65), null, `${f}: ground at arrival`);
  }
  const street = fx("01_lantern_street");
  const open = adaptWorldV4(street).scene.manifest.forms.flatMap((f) => f.parts).filter((p) => p.openings?.length);
  assert.ok(open.length >= 1 && open[0].openings.length === 3, "the box-minus-boxes facade became a wall with three true openings");
  const mutate = (fn) => { const w = clone(street); fn(w); return adaptWorldV4(w); };
  assert.equal(mutate((w) => { w.definitions.push({ id: "loop-a", op: "group", parts: [{ definition: "loop-b", position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] }] }, { id: "loop-b", op: "group", parts: [{ definition: "loop-a", position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] }] }); w.entities.push({ ...w.entities[0], id: "loopy", definition: "loop-a" }); }).ok, false, "cycles");
  assert.equal(mutate((w) => { w.definitions[0].op = "teleport"; }).ok, false, "unknown operation");
  assert.equal(mutate((w) => { w.entities[0].script = "alert(1)"; }).ok, false, "unknown field");
  assert.equal(mutate((w) => { w.entities[0].definition = "nowhere"; }).ok, false, "dangling reference");
  assert.equal(mutate((w) => { w.definitions.push({ id: "round-cut", op: "difference", left: { definition: "wall", position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] }, right: { definition: "lantern", position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] } }); w.entities.push({ ...w.entities[1], id: "cut2", definition: "round-cut" }); }).ok, false, "a cut that cannot be made honestly is refused, not approximated");
});

test("the engine regenerates its matter when the clock, emergence or camera move — a scene without walkers is not frozen blank", () => {
  const e = read("src/lib/timelines/engine.ts");
  assert.match(e, /for \(const m of meshes\) m\.updateVersion\(\)/);
  assert.match(e, /t !== prevT/);
});
/* ---------------- Route A: photographic memories ---------------- */

test("a photograph lifts into finite, camera-facing matter within budget; the sky dissolves; breaks in depth streak", async () => {
  const { liftView } = await import("../../src/lib/timelines/photo/lift.ts");
  const W = 160, H = 90, rgba = new Uint8ClampedArray(W * H * 4).fill(200);
  const dw = 80, dh = 45, depth = new Float32Array(dw * dh);
  // the top fifth is sky (farthest); a near wall on the left half, a far street on the right: a hard break between them
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) depth[y * dw + x] = y < dh / 5 ? 0 : x < dw / 2 ? 0.9 : 0.25;
  const out = [];
  const n = liftView({ rgba, width: W, height: H, depth, depthWidth: dw, depthHeight: dh, yaw: 0, hfov: 1.25 }, { budget: 6000, halftone: 0.4 }, (...a) => out.push(a));
  assert.equal(n, out.length);
  assert.ok(n > 3000 && n <= 6000, `within budget (${n})`);
  assert.ok(unitQuats(out), "finite, unit rotations");
  assert.ok(out.every((a) => a[1] < 1.65 + 40), "nothing from the sky rows");
  const big = Math.max(...out.map((a) => Math.max(a[3], a[4]) / Math.min(a[3], a[4])));
  assert.ok(big > 3, "matter streaks across the break in depth");
  // the yaw turns the view: a view turned left (+60°) lies toward −x
  const left = [];
  liftView({ rgba, width: W, height: H, depth, depthWidth: dw, depthHeight: dh, yaw: Math.PI / 3, hfov: 1.25 }, { budget: 2000 }, (...a) => left.push(a));
  assert.ok(left.reduce((s, a) => s + a[0], 0) / left.length < -1);
});

test("photographic memories: off unless switched on; only what the Mirror composed is painted; the founder's rest law is untouched", async () => {
  const { photoMode } = await import("../../src/lib/server/timelines-flag.ts").catch(() => ({ photoMode: null }));
  if (photoMode) {
    assert.equal(photoMode({}), "off");
    assert.equal(photoMode({ VERCEL_ENV: "production", LIVING_PHOTO: "founder" }), "founder");
    assert.equal(photoMode({ LIVING_PHOTO: "yes" }), "off");
  }
  const route = read("src/app/api/timelines/photo/route.ts");
  assert.match(route, /photoAllowed\(req\)/);
  assert.match(route, /verifySpec\(/, "unsigned descriptions are refused");
  assert.match(route, /rateLimitShared\(/);
  assert.match(route, /ctl\.signal/);
  assert.doesNotMatch(route, /spendWalletCredits|meterRoute/, "no charge in the founder's preview");
  const lib = read("src/lib/server/memory-photo.ts");
  assert.match(lib, /timingSafeEqual/);
  assert.match(lib, /SAME place, standing on exactly the same spot/, "turned views are painted from the master photograph");
  assert.match(lib, /inlineData: \{ mimeType: from\.mime, data: from\.b64 \}/);
  assert.match(read("src/lib/image-engine.ts"), /const BRUSHES_REST = true;/, "the general brushes stay at rest");
  const compose = read("src/app/api/timelines/compose/route.ts");
  assert.match(compose, /photoOn \? LAW \+ PHOTO_LAW : LAW/, "the photographic description is asked only when the door is open");
  assert.match(compose, /woven from the Mirror's own Akashic channeling/, "the photographs come from the channeling, its scenes woven into one place");
  assert.match(compose, /signSpec\(spec, user\.id\)/);
  assert.match(compose, /derivedSpec\(plan, context\)/, "if the Mirror omits the description, it is woven from its channeling");
  assert.match(read("src/lib/timelines/photo/depth.ts"), /depth-anything-v2-small/, "the Apache-2.0 small model only");
});


test("wider memories: a full circle of views and a second standing point ahead, each painted from a photograph of the same memory", () => {
  const lib = read("src/lib/server/memory-photo.ts");
  assert.match(lib, /TURNS = \[60, -60, 120, -120, 180\]/);
  assert.match(lib, /walking about 14 metres straight ahead/);
  const route = read("src/app/api/timelines/photo/route.ts");
  assert.match(route, /TURNS as readonly number\[\]\)\.includes/, "only the known turns are accepted");
  assert.match(route, /if \(side\) \{/, "a turned or ahead view always needs the photograph it is painted from");
  const door = read("src/components/mirror/timelines/MemoryDoor.tsx");
  assert.match(door, /turned\(180, 0\.08\)/);
  assert.match(door, /aheadTurned\(60\), aheadTurned\(-60\)/);
  assert.match(door, /\[Symbol\.asyncIterator\]/, "re-entering replays every view without painting again");
  const eng = read("src/lib/timelines/engine.ts");
  assert.match(eng, /stations\.add\(key\)/, "a new standing point gets its own ground and a path to it");
});