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
  assert.match(r, /PATIENCE_MS = 1\d_000/);
  assert.match(r, /Promise\.race/);
  assert.match(r, /cleanPlan\(/);
  assert.match(r, /directScene\(plan/);
  assert.match(r, /validateManifest\(manifest\)/);
  assert.match(r, /fromWords\(context/, "a late or broken answer still raises this story, not a stock sample");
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
