/* ------------------------------------------------------------------ */
/*  LIVING REALITY V4 — THE SAFE ADAPTER (2026-12-16).                 */
/*                                                                     */
/*  Reads the V4 kit's proposed world graph ("v4-proposal-1": typed    */
/*  definitions box · sphere · lathe · sweep · group · difference,     */
/*  entities with parents, materials, tracks) and lowers it into the   */
/*  live 0.2 manifest the engine already compiles, walks and renders.  */
/*  Strict first: unknown keys, bad ids, dangling links, cycles, depth */
/*  and expansion are refused before anything is built. A cut that    */
/*  cannot be made honestly (anything but a box minus boxes that pass  */
/*  through it) is refused by name — never approximated into another  */
/*  shape. The result passes validateManifest like everything else.    */
/*                                                                     */
/*  Euler degrees are [x, y, z] applied Y (yaw) · X (pitch) · Z (roll) */
/*  — the kit's declared order and the engine's own. Boxes and spheres */
/*  are centred on their position; lathes stand on it.                 */
/* ------------------------------------------------------------------ */

import { validateManifest, type Classification, type Form, type LivingScene, type Manifest, type Material, type Opening, type Part, type Pattern, type SceneObject, type Track, type Vec } from "../manifest.ts";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const ID = /^[a-z][a-z0-9_-]{0,47}$/;
const TEXT = /^[^<>\u0000-\u001f]+$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const MAX_DEPTH = 6;
const MAX_UNITS = 2400; // flattened parts across the whole world

export interface AdaptResult { ok: true; scene: LivingScene; parts: number }
export interface AdaptFailure { ok: false; errors: string[] }

const DEG = Math.PI / 180;
/** Y · X · Z rotation (row-major 3×3) from [x, y, z] degrees */
function rot(r: Vec): number[] {
  const [x, y, z] = [r[0] * DEG, r[1] * DEG, r[2] * DEG];
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(x), sp = Math.sin(x), cr = Math.cos(z), sr = Math.sin(z);
  return [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp, cp * sr, cp * cr, -sp, -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp];
}
const mul = (a: number[], b: number[]) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
const apply = (m: number[], v: Vec): Vec => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** the engine's [yaw, pitch, roll] from a Y·X·Z matrix */
const euler = (m: number[]): Vec => {
  const pitch = Math.asin(Math.max(-1, Math.min(1, -m[5])));
  return [Math.atan2(m[2], m[8]) / DEG, pitch / DEG, Math.atan2(m[3], m[4]) / DEG];
};

interface Xf { p: Vec; m: number[]; s: Vec }
const IDENT: Xf = { p: [0, 0, 0], m: [1, 0, 0, 0, 1, 0, 0, 0, 1], s: [1, 1, 1] };
/** parent ∘ child (scale applied component-wise in the parent's frame: shear is not represented) */
const compose = (a: Xf, b: Xf): Xf => ({
  p: ((q) => [a.p[0] + q[0], a.p[1] + q[1], a.p[2] + q[2]] as Vec)(apply(a.m, [b.p[0] * a.s[0], b.p[1] * a.s[1], b.p[2] * a.s[2]])),
  m: mul(a.m, b.m),
  s: [a.s[0] * b.s[0], a.s[1] * b.s[1], a.s[2] * b.s[2]],
});

/** a placed primitive before it becomes an engine part */
interface Prim { op: "box" | "sphere" | "lathe" | "sweep"; def: Obj; xf: Xf; openings?: Opening[] }

export function adaptWorldV4(raw: unknown): AdaptResult | AdaptFailure {
  const e: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ["the world must be an object"] };
  const TOP = ["version", "title", "intent", "classification", "origin", "seed", "durationSec", "spawn", "materials", "regions", "definitions", "entities", "tracks"];
  for (const k of Object.keys(raw)) if (!TOP.includes(k)) e.push(`unknown field "${k}"`);
  for (const k of TOP) if (raw[k] === undefined) e.push(`${k}: required`);
  if (raw.version !== "v4-proposal-1") e.push('version: must be "v4-proposal-1"');
  const text = (v: unknown, max: number, w: string) => (typeof v === "string" && v.length >= 1 && v.length <= max && TEXT.test(v) && !/javascript:|https?:\/\//i.test(v) ? v : (e.push(`${w}: text of 1–${max} plain characters`), ""));
  const num = (v: unknown, lo: number, hi: number, w: string) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : (e.push(`${w}: a number in ${lo}..${hi}`), lo));
  const vec = (v: unknown, lo: number, hi: number, w: string): Vec => (Array.isArray(v) && v.length === 3 ? [num(v[0], lo, hi, `${w}[0]`), num(v[1], lo, hi, `${w}[1]`), num(v[2], lo, hi, `${w}[2]`)] : (e.push(`${w}: [x, y, z]`), [0, 0, 0]));
  const id = (v: unknown, w: string) => (typeof v === "string" && ID.test(v) ? v : (e.push(`${w}: an id`), "x"));
  const keys = (o: Obj, allowed: string[], w: string) => { for (const k of Object.keys(o)) if (!allowed.includes(k)) e.push(`${w}: unknown field "${k}"`); };

  const title = text(raw.title, 100, "title"), intent = text(raw.intent, 500, "intent");
  const classification: Classification = raw.classification === "historical-reconstruction" ? "historical-reconstruction" : raw.classification === "speculative" ? "speculative-future" : raw.classification === "imagined" ? "symbolic-imagined" : (e.push("classification: unknown"), "symbolic-imagined");
  const origin = raw.origin;
  if (!["qa-fixture", "model-composed", "deterministic-simplified"].includes(origin as string)) e.push("origin: unknown");
  const seed = Math.round(num(raw.seed, 0, 2147483647, "seed"));
  const duration = num(raw.durationSec, 1, 900, "durationSec");
  const spawn = vec(raw.spawn, -256, 256, "spawn");

  /* materials → the engine's material, exact colour, surface pattern and light */
  const mats = new Map<string, { material: Material; color: string; pattern: Pattern; glow: number }>();
  for (const [i, m] of (Array.isArray(raw.materials) ? raw.materials.slice(0, 24) : (e.push("materials: a list"), [])).entries()) {
    if (!isObj(m)) { e.push(`materials[${i}]: an object`); continue; }
    keys(m, ["id", "color", "roughness", "opacity", "emission", "pattern"], `materials[${i}]`);
    const mid = id(m.id, `materials[${i}].id`);
    if (mats.has(mid)) e.push(`materials[${i}].id: "${mid}" twice`);
    const color = typeof m.color === "string" && HEX.test(m.color) ? m.color : (e.push(`materials[${i}].color: #rrggbb`), "#FFFFFF");
    const opacity = num(m.opacity ?? 1, 0.05, 1, `materials[${i}].opacity`), emission = num(m.emission ?? 0, 0, 1, `materials[${i}].emission`);
    num(m.roughness ?? 0.5, 0, 1, `materials[${i}].roughness`);
    const pat = m.pattern ?? "plain";
    const map: Record<string, [Material, Pattern]> = { plain: ["pearl", "plain"], masonry: ["stone", "courses"], wood: ["wood", "bands"], fabric: ["fabric", "plain"], veins: ["pearl", "veins"], facets: ["crystal", "facets"], organic: ["foliage", "veins"] };
    if (!map[pat as string]) e.push(`materials[${i}].pattern: unknown "${String(pat)}"`);
    const [base, pattern] = map[pat as string] ?? ["pearl", "plain"];
    mats.set(mid, { material: emission >= 0.5 ? "light" : opacity < 0.6 ? "glass" : base, color, pattern, glow: emission });
  }

  /* definitions: typed, bounded; groups and differences only refer to definitions that exist, without cycles */
  const defs = new Map<string, Obj>();
  for (const [i, d] of (Array.isArray(raw.definitions) ? raw.definitions.slice(0, 96) : (e.push("definitions: a list"), [])).entries()) {
    if (!isObj(d)) { e.push(`definitions[${i}]: an object`); continue; }
    const did = id(d.id, `definitions[${i}].id`);
    if (defs.has(did)) e.push(`definitions[${i}].id: "${did}" twice`);
    const w = `definitions[${i}] (${did})`;
    switch (d.op) {
      case "box": keys(d, ["id", "op", "size"], w); vec(d.size, 0.02, 64, `${w}.size`); break;
      case "sphere": keys(d, ["id", "op", "radius"], w); num(d.radius, 0.02, 32, `${w}.radius`); break;
      case "lathe":
        keys(d, ["id", "op", "profile", "radialSegments"], w);
        if (!Array.isArray(d.profile) || d.profile.length < 2 || d.profile.length > 32) e.push(`${w}.profile: 2–32 points`);
        else d.profile.forEach((q, k) => { if (!Array.isArray(q) || q.length !== 2) e.push(`${w}.profile[${k}]: [radius, height]`); else { num(q[0], 0, 32, `${w}.profile[${k}][0]`); num(q[1], 0, 32, `${w}.profile[${k}][1]`); } });
        num(d.radialSegments, 8, 128, `${w}.radialSegments`);
        break;
      case "sweep":
        keys(d, ["id", "op", "path", "profile", "samplesPerSpan"], w);
        if (!Array.isArray(d.path) || d.path.length < 2 || d.path.length > 16) e.push(`${w}.path: 2–16 points (the engine's limit)`);
        else d.path.forEach((q, k) => vec(q, -60, 60, `${w}.path[${k}]`));
        if (!Array.isArray(d.profile) || d.profile.length < 3 || d.profile.length > 24) e.push(`${w}.profile: 3–24 points (the engine's limit)`);
        else d.profile.forEach((q, k) => { if (!Array.isArray(q) || q.length !== 2) e.push(`${w}.profile[${k}]: [x, y]`); else { num(q[0], -16, 16, `${w}.profile[${k}][0]`); num(q[1], -16, 16, `${w}.profile[${k}][1]`); } });
        num(d.samplesPerSpan, 1, 12, `${w}.samplesPerSpan`);
        break;
      case "group": keys(d, ["id", "op", "parts"], w); if (!Array.isArray(d.parts) || d.parts.length < 1 || d.parts.length > 24) e.push(`${w}.parts: 1–24`); break;
      case "difference": keys(d, ["id", "op", "left", "right"], w); if (!isObj(d.left) || !isObj(d.right)) e.push(`${w}: left and right`); break;
      default: e.push(`${w}.op: "${String(d.op)}" is not an operation this engine has`);
    }
    defs.set(did, d);
  }
  const refOf = (r: unknown, w: string): { def: string; xf: Xf } | null => {
    if (!isObj(r)) { e.push(`${w}: a part reference`); return null; }
    keys(r, ["definition", "position", "rotationDeg", "scale"], w);
    const def = id(r.definition, `${w}.definition`);
    if (!defs.has(def)) e.push(`${w}: no definition "${def}"`);
    const s = vec(r.scale, 0.05, 12, `${w}.scale`);
    return { def, xf: { p: vec(r.position, -64, 64, `${w}.position`), m: rot(vec(r.rotationDeg, -180, 180, `${w}.rotationDeg`)), s } };
  };
  if (e.length) return { ok: false, errors: e.slice(0, 40) };

  /* flatten a definition into placed primitives (depth-limited, cycle-checked, counted) */
  let units = 0;
  const flatten = (did: string, xf: Xf, trail: string[]): Prim[] => {
    if (trail.includes(did)) { e.push(`definition cycle: ${[...trail, did].join(" → ")}`); return []; }
    if (trail.length >= MAX_DEPTH) { e.push(`definition "${did}": nested deeper than ${MAX_DEPTH}`); return []; }
    const d = defs.get(did)!;
    const next = [...trail, did];
    if (d.op === "group") return (d.parts as unknown[]).flatMap((r, k) => { const ref = refOf(r, `${did}.parts[${k}]`); return ref && defs.has(ref.def) ? flatten(ref.def, compose(xf, ref.xf), next) : []; });
    if (d.op === "difference") {
      const L = refOf(d.left, `${did}.left`), R = refOf(d.right, `${did}.right`);
      if (!L || !R || !defs.has(L.def) || !defs.has(R.def)) return [];
      const left = flatten(L.def, L.xf, next), right = flatten(R.def, R.xf, next);
      // the one cut made honestly: a single box minus boxes that pass straight through it (doors and windows)
      if (left.length !== 1 || left[0].op !== "box") { e.push(`difference "${did}": only a box can be cut here`); return []; }
      const lx = left[0].xf, ls = (left[0].def.size as Vec).map((v, k) => v * lx.s[k]) as Vec;
      const inv = [lx.m[0], lx.m[3], lx.m[6], lx.m[1], lx.m[4], lx.m[7], lx.m[2], lx.m[5], lx.m[8]];
      const openings: Opening[] = [];
      for (const c of right) {
        const rel = mul(inv, c.xf.m);
        const aligned = Math.abs(rel[0] - 1) < 1e-3 && Math.abs(rel[4] - 1) < 1e-3 && Math.abs(rel[8] - 1) < 1e-3;
        if (c.op !== "box" || !aligned) { e.push(`difference "${did}": only straight box cuts can be made here`); return []; }
        const cs = (c.def.size as Vec).map((v, k) => v * c.xf.s[k]) as Vec;
        const q = apply(inv, [c.xf.p[0] - lx.p[0], c.xf.p[1] - lx.p[1], c.xf.p[2] - lx.p[2]]);
        if (cs[2] < ls[2] * 0.9) { e.push(`difference "${did}": a cut must pass through the whole depth`); return []; }
        openings.push({ x: q[0], y: Math.max(0, q[1] - cs[1] / 2 + ls[1] / 2), w: cs[0], h: Math.min(cs[1], ls[1]), arch: false });
      }
      units += 1;
      return [{ op: "box", def: left[0].def, xf: compose(xf, lx), openings }];
    }
    units += 1;
    return [{ op: d.op as Prim["op"], def: d, xf }];
  };

  /* primitives → engine parts (in the entity's own frame) */
  const toPart = (p: Prim, mat: { material: Material; color: string; pattern: Pattern; glow: number }): Part => {
    const [yaw, pitch, roll] = euler(p.xf.m);
    const base = { rot: [yaw, pitch, roll] as Vec, material: mat.material, color: mat.color, pattern: mat.pattern, glow: mat.glow, sides: 0, taper: 1 };
    const up = apply(p.xf.m, [0, 1, 0]);
    if (p.op === "box") {
      const s = (p.def.size as Vec).map((v, k) => v * p.xf.s[k]) as Vec;
      // centred → standing on its base (along its own up)
      const at: Vec = [p.xf.p[0] - up[0] * s[1] / 2, p.xf.p[1] - up[1] * s[1] / 2, p.xf.p[2] - up[2] * s[1] / 2];
      return { ...base, shape: "block", at, size: s, ...(p.openings?.length ? { openings: p.openings.slice(0, 8) } : {}) };
    }
    if (p.op === "sphere") {
      const r = p.def.radius as number;
      const s: Vec = [2 * r * p.xf.s[0], 2 * r * p.xf.s[1], 2 * r * p.xf.s[2]];
      return { ...base, shape: "sphere", at: [p.xf.p[0] - up[0] * s[1] / 2, p.xf.p[1] - up[1] * s[1] / 2, p.xf.p[2] - up[2] * s[1] / 2], size: s };
    }
    if (p.op === "lathe") {
      const prof = (p.def.profile as [number, number][]).slice(0, 24).map(([r, y]) => [r * (p.xf.s[0] + p.xf.s[2]) / 2, y * p.xf.s[1]] as [number, number]);
      const R = Math.max(0.02, ...prof.map((q) => q[0])), H = Math.max(0.02, ...prof.map((q) => q[1]));
      return { ...base, shape: "lathe", at: p.xf.p, size: [2 * R, H, 2 * R], profile: prof };
    }
    const path = (p.def.path as Vec[]).map((q) => [q[0] * p.xf.s[0], q[1] * p.xf.s[1], q[2] * p.xf.s[2]] as Vec);
    const prof = (p.def.profile as [number, number][]).map(([x, y]) => [x * p.xf.s[0], y * p.xf.s[1]] as [number, number]);
    const ext = (k: 0 | 1 | 2) => Math.max(0.05, ...path.map((q) => Math.abs(q[k])));
    return { ...base, shape: "sweep", at: p.xf.p, size: [ext(0) * 2, ext(1), ext(2) * 2], path, profile: prof };
  };

  /* entities: parents first (cycle-checked), each becomes a placed form of its definition in its material */
  const ents = new Map<string, Obj>();
  for (const [i, en] of (Array.isArray(raw.entities) ? raw.entities.slice(0, 192) : []).entries()) {
    if (!isObj(en)) { e.push(`entities[${i}]: an object`); continue; }
    keys(en, ["id", "definition", "material", "region", "position", "rotationDeg", "scale", "role", "label", "parent"], `entities[${i}]`);
    const eid = id(en.id, `entities[${i}].id`);
    if (ents.has(eid) || defs.has(eid)) e.push(`entities[${i}].id: "${eid}" is not unique`);
    if (!defs.has(en.definition as string)) e.push(`entities[${i}]: no definition "${String(en.definition)}"`);
    if (!mats.has(en.material as string)) e.push(`entities[${i}]: no material "${String(en.material)}"`);
    if (!["structure", "walkable", "detail", "actor", "atmosphere"].includes(en.role as string)) e.push(`entities[${i}].role: unknown`);
    text(en.label, 100, `entities[${i}].label`);
    ents.set(eid, en);
  }
  const worldXf = (eid: string, trail: string[] = []): Xf => {
    const en = ents.get(eid)!;
    if (trail.includes(eid) || trail.length > MAX_DEPTH) { e.push(`entity parents form a cycle or run too deep at "${eid}"`); return IDENT; }
    const local: Xf = { p: vec(en.position, -256, 256, `${eid}.position`), m: rot(vec(en.rotationDeg, -180, 180, `${eid}.rotationDeg`)), s: vec(en.scale, 0.05, 12, `${eid}.scale`) };
    if (typeof en.parent === "string") { if (!ents.has(en.parent)) { e.push(`${eid}: no parent "${en.parent}"`); return local; } return compose(worldXf(en.parent, [...trail, eid]), local); }
    return local;
  };
  if (e.length) return { ok: false, errors: e.slice(0, 40) };

  const forms: Form[] = [];
  const objects: SceneObject[] = [];
  const formOf = new Map<string, string>();
  for (const [eid, en] of ents) {
    const xf = worldXf(eid);
    // the entity's yaw is the placement; any pitch, roll and scale are baked into its own parts
    const [yaw] = euler(xf.m);
    const yawM = rot([0, yaw, 0]);
    const inner: Xf = { p: [0, 0, 0], m: mul([yawM[0], yawM[3], yawM[6], yawM[1], yawM[4], yawM[7], yawM[2], yawM[5], yawM[8]], xf.m), s: xf.s };
    const prims = flatten(en.definition as string, inner, []);
    if (e.length) return { ok: false, errors: e.slice(0, 40) };
    if (units > MAX_UNITS) return { ok: false, errors: [`the world expands to more than ${MAX_UNITS} parts`] };
    if (!prims.length) continue;
    const mat = mats.get(en.material as string)!;
    const key = `${en.definition}|${en.material}|${inner.m.map((v) => v.toFixed(3)).join(",")}|${inner.s.join(",")}`;
    let fid = formOf.get(key);
    if (!fid) {
      fid = `${en.definition}-${forms.length}`.slice(0, 40);
      // a definition larger than one form's 24 parts is placed as several forms side by side
      const parts = prims.map((p) => toPart(p, mat));
      for (let k = 0; k < parts.length; k += 24) forms.push({ id: k ? `${fid}-${k / 24}` : fid, parts: parts.slice(k, k + 24) });
      formOf.set(key, fid);
    }
    const chunks = Math.ceil(prims.length / 24);
    for (let k = 0; k < chunks; k++) {
      objects.push({ id: (k ? `${eid}-${k}` : eid).slice(0, 40), kind: "form", form: k ? `${fid}-${k}` : fid, position: xf.p, size: [1, 1, 1], yawDeg: ((yaw + 540) % 360) - 180, material: mat.material, detail: 3 });
    }
  }

  const tracks: Track[] = [];
  for (const [i, t] of (Array.isArray(raw.tracks) ? raw.tracks.slice(0, 24) : []).entries()) {
    if (!isObj(t)) continue;
    keys(t, ["entity", "kind", "axis", "amplitude", "frequency", "phase"], `tracks[${i}]`);
    if (!ents.has(t.entity as string)) { e.push(`tracks[${i}]: no entity "${String(t.entity)}"`); continue; }
    if (!["float", "sway", "pulse", "spin"].includes(t.kind as string)) { e.push(`tracks[${i}].kind: unknown`); continue; }
    tracks.push({ objectId: t.entity as string, effect: t.kind as Track["effect"], start: 0, end: Math.min(120, duration), strength: Math.min(1, num(t.amplitude, 0, 12, `tracks[${i}].amplitude`) * 4 + 0.2) });
  }
  if (e.length) return { ok: false, errors: e.slice(0, 40) };

  const hotspots = [...ents].filter(([, en]) => en.role === "structure" || en.role === "actor").slice(0, 6).map(([eid, en]) => ({ objectId: eid, label: String(en.label).slice(0, 72), question: `Tell me about ${String(en.label)}`.slice(0, 220) }));
  const manifest: Manifest = {
    version: "0.2", seed, title: title.slice(0, 90), userIntent: intent.slice(0, 350), classification,
    context: origin === "qa-fixture" ? "A hand-authored test world from the V4 kit — not composed by the Mirror." : origin === "deterministic-simplified" ? "A simplified preview — not composed by the Mirror." : "Composed by the Mirror as a digital interpretation.",
    sceneDuration: Math.min(120, Math.max(5, duration)),
    style: { background: "#080A0F", palette: ["#ECE6DA", "#D9BA86", "#B4C3D0", "#4A4436", "#9C3B2E"], translucency: 0.15, echoIntensity: 0.2, ambient: 0.4 },
    spawn, objects: objects.slice(0, 80), walkPaths: [], tracks: tracks.filter((t) => objects.some((o) => o.id === t.objectId)), hotspots: hotspots.filter((h) => objects.some((o) => o.id === h.objectId)), forms,
  };
  const v = validateManifest(manifest);
  if (!v.ok) return { ok: false, errors: v.errors };
  const sceneOrigin: LivingScene["origin"] = origin === "model-composed" ? "composed" : origin === "deterministic-simplified" ? "simplified" : "sample";
  return { ok: true, parts: units, scene: { origin: sceneOrigin, manifest: v.manifest, narration: [{ at: 1, text: manifest.context }], ...(origin === "qa-fixture" ? { note: "A test world from the V4 kit, authored by hand." } : {}) } };
}
