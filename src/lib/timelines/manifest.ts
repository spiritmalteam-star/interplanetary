/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — THE SCENE MANIFEST (v0.1, after the founder's kit). */
/*                                                                     */
/*  The Mirror never writes code for the visitor's device. It writes a */
/*  MANIFEST: bounded data naming known generators (wall, archway,     */
/*  column, dome …), their place, size, material and time tracks. This */
/*  gate checks it strictly — unknown fields, unknown generators,      */
/*  non-finite numbers, duplicate ids, dangling references, unbounded  */
/*  repeats and oversized scenes are refused, with the reasons said.   */
/*  Nothing in a manifest is ever executed — it is only read.          */
/* ------------------------------------------------------------------ */

export const KINDS = [
  "wall", "archway", "column", "dome", "floor", "vault", "tower", "bridge", "garden", "figure", "water", "canopy", "stairs", "roof", "vessel",
  /* landscape and story shapes (2026-12-16) */
  "terrain", "mountain", "moon", "tree", "rock", "fire", "tent", "pyramid", "obelisk", "house", "statue",
] as const;
export type Kind = (typeof KINDS)[number];

export const MATERIALS = ["stone", "pearl", "silver", "gold", "fabric", "water", "foliage", "wood", "glass"] as const;
export type Material = (typeof MATERIALS)[number];

export const EFFECTS = ["echo", "materialize", "walk", "sway", "ripple"] as const;
export type Effect = (typeof EFFECTS)[number];

export const CLASSIFICATIONS = ["historical-style-fiction", "historical-reconstruction", "speculative-future", "symbolic-imagined"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  "historical-style-fiction": "Historical-style fiction",
  "historical-reconstruction": "Historical reconstruction",
  "speculative-future": "Speculative future — not a prediction",
  "symbolic-imagined": "Symbolic, imagined",
};

export type Vec = [number, number, number];

export interface SceneObject {
  id: string;
  kind: Kind;
  position: Vec;
  size: Vec;
  yawDeg: number;
  material: Material;
  detail: number;
  repeat?: { count: number; step: Vec };
}

export interface Hotspot { objectId: string; label: string; question: string }
export interface Track { objectId: string; effect: Effect; start: number; end: number; strength: number; path?: Vec[] }

export interface Manifest {
  version: "0.1";
  seed: number;
  title: string;
  userIntent: string;
  classification: Classification;
  context: string;
  sceneDuration: number;
  style: { background: string; palette: string[]; translucency: number; echoIntensity: number; ambient: number };
  spawn: Vec;
  objects: SceneObject[];
  walkPaths: Vec[][];
  tracks: Track[];
  hotspots: Hotspot[];
}

/** what the visitor reads and hears alongside the world (kept beside the manifest, not inside it) */
export interface Narration { at: number; text: string }

export interface LivingScene {
  manifest: Manifest;
  narration: Narration[];
  /** when the visitor's request could not be built as asked: the honest note shown on entry */
  note?: string;
  /** "composed" by the Mirror for this visitor, or a named "sample" from the library */
  origin: "composed" | "sample";
}

/** the largest scene the compiler accepts (after repeats are expanded) */
export const MAX_EXPANDED = 360;

type Errs = string[];

const TOP_KEYS = ["version", "seed", "title", "userIntent", "classification", "context", "sceneDuration", "style", "spawn", "objects", "walkPaths", "tracks", "hotspots"];
const STYLE_KEYS = ["background", "palette", "translucency", "echoIntensity", "ambient"];
const OBJ_KEYS = ["id", "kind", "position", "size", "yawDeg", "material", "detail", "repeat"];
const TRACK_KEYS = ["objectId", "effect", "start", "end", "strength", "path"];
const HOT_KEYS = ["objectId", "label", "question"];
const ID = /^[a-z][a-z0-9_-]{0,39}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const extra = (o: Record<string, unknown>, allowed: string[], where: string, e: Errs) => {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) e.push(`${where}: unknown field "${k}"`);
};
const num = (v: unknown, lo: number, hi: number, where: string, e: Errs, int = false): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) { e.push(`${where}: must be a finite number`); return lo; }
  if (int && !Number.isInteger(v)) e.push(`${where}: must be a whole number`);
  if (v < lo || v > hi) e.push(`${where}: must be between ${lo} and ${hi}`);
  return v;
};
const vec = (v: unknown, lo: number, hi: number, where: string, e: Errs): Vec => {
  if (!Array.isArray(v) || v.length !== 3) { e.push(`${where}: must be [x, y, z]`); return [0, 0, 0]; }
  return [num(v[0], lo, hi, `${where}[0]`, e), num(v[1], lo, hi, `${where}[1]`, e), num(v[2], lo, hi, `${where}[2]`, e)];
};
/** text is shown, never run: control characters and markup are refused outright */
const text = (v: unknown, min: number, max: number, where: string, e: Errs): string => {
  if (typeof v !== "string") { e.push(`${where}: must be text`); return ""; }
  const s = v.trim();
  if (s.length < min || s.length > max) e.push(`${where}: must be ${min}–${max} characters`);
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]|javascript:|https?:\/\//i.test(s)) e.push(`${where}: contains markup, a link or control characters`);
  return s;
};

export type ValidateResult = { ok: true; manifest: Manifest; expanded: number } | { ok: false; errors: string[] };

/** the strict gate (mirrors the kit's scene.schema.json, plus the checks a schema cannot express) */
export function validateManifest(raw: unknown): ValidateResult {
  const e: Errs = [];
  if (!isObj(raw)) return { ok: false, errors: ["the manifest must be an object"] };
  extra(raw, TOP_KEYS, "manifest", e);
  if (raw.version !== "0.1") e.push('version: must be "0.1"');
  const seed = num(raw.seed, 0, 2147483647, "seed", e, true);
  const title = text(raw.title, 1, 90, "title", e);
  const userIntent = text(raw.userIntent, 1, 350, "userIntent", e);
  const classification = (CLASSIFICATIONS as readonly string[]).includes(raw.classification as string) ? (raw.classification as Classification) : (e.push("classification: unknown"), "symbolic-imagined");
  const context = text(raw.context, 1, 500, "context", e);
  const sceneDuration = num(raw.sceneDuration, 5, 120, "sceneDuration", e);

  const st = isObj(raw.style) ? raw.style : (e.push("style: required"), {});
  extra(st, STYLE_KEYS, "style", e);
  const background = typeof st.background === "string" && HEX.test(st.background) ? st.background : (e.push("style.background: must be #rrggbb"), "#080A0F");
  const palette = Array.isArray(st.palette) && st.palette.length >= 3 && st.palette.length <= 8 && st.palette.every((c) => typeof c === "string" && HEX.test(c)) ? (st.palette as string[]) : (e.push("style.palette: 3–8 colours #rrggbb"), ["#E9E8DF", "#D9BA86", "#B4C3D0"]);
  const style = {
    background,
    palette,
    translucency: num(st.translucency, 0, 1, "style.translucency", e),
    echoIntensity: num(st.echoIntensity, 0, 1, "style.echoIntensity", e),
    ambient: num(st.ambient, 0, 1, "style.ambient", e),
  };
  const spawn = vec(raw.spawn, -200, 200, "spawn", e);

  const objects: SceneObject[] = [];
  const ids = new Set<string>();
  let expanded = 0;
  if (!Array.isArray(raw.objects) || raw.objects.length < 1 || raw.objects.length > 80) e.push("objects: 1–80 objects");
  for (const [i, o] of (Array.isArray(raw.objects) ? raw.objects.slice(0, 80) : []).entries()) {
    const w = `objects[${i}]`;
    if (!isObj(o)) { e.push(`${w}: must be an object`); continue; }
    extra(o, OBJ_KEYS, w, e);
    const id = typeof o.id === "string" && ID.test(o.id) ? o.id : (e.push(`${w}.id: lowercase letters, digits, - or _ (≤40)`), `x${i}`);
    if (ids.has(id)) e.push(`${w}.id: "${id}" is used twice`);
    ids.add(id);
    if (!(KINDS as readonly string[]).includes(o.kind as string)) e.push(`${w}.kind: "${String(o.kind)}" is not a generator this engine has`);
    if (!(MATERIALS as readonly string[]).includes(o.material as string)) e.push(`${w}.material: unknown "${String(o.material)}"`);
    let repeat: SceneObject["repeat"];
    if (o.repeat !== undefined) {
      if (!isObj(o.repeat)) e.push(`${w}.repeat: must be { count, step }`);
      else {
        extra(o.repeat, ["count", "step"], `${w}.repeat`, e);
        repeat = { count: num(o.repeat.count, 1, 24, `${w}.repeat.count`, e, true), step: vec(o.repeat.step, -200, 200, `${w}.repeat.step`, e) };
      }
    }
    expanded += repeat?.count ?? 1;
    objects.push({
      id,
      kind: o.kind as Kind,
      position: vec(o.position, -200, 200, `${w}.position`, e),
      size: vec(o.size, 0.01, 100, `${w}.size`, e),
      yawDeg: num(o.yawDeg, -360, 360, `${w}.yawDeg`, e),
      material: o.material as Material,
      detail: num(o.detail, 1, 5, `${w}.detail`, e, true),
      ...(repeat ? { repeat } : {}),
    });
  }
  if (expanded > MAX_EXPANDED) e.push(`objects: ${expanded} after repeats — at most ${MAX_EXPANDED}`);

  const walkPaths: Vec[][] = [];
  if (!Array.isArray(raw.walkPaths) || raw.walkPaths.length > 8) e.push("walkPaths: up to 8 paths");
  for (const [i, p] of (Array.isArray(raw.walkPaths) ? raw.walkPaths.slice(0, 8) : []).entries()) {
    if (!Array.isArray(p) || p.length < 2 || p.length > 16) { e.push(`walkPaths[${i}]: 2–16 points`); continue; }
    walkPaths.push(p.map((v, j) => vec(v, -200, 200, `walkPaths[${i}][${j}]`, e)));
  }

  const tracks: Track[] = [];
  if (!Array.isArray(raw.tracks) || raw.tracks.length > 24) e.push("tracks: up to 24");
  for (const [i, t] of (Array.isArray(raw.tracks) ? raw.tracks.slice(0, 24) : []).entries()) {
    const w = `tracks[${i}]`;
    if (!isObj(t)) { e.push(`${w}: must be an object`); continue; }
    extra(t, TRACK_KEYS, w, e);
    const objectId = typeof t.objectId === "string" ? t.objectId : "";
    if (!ids.has(objectId)) e.push(`${w}.objectId: no object "${objectId}"`);
    if (!(EFFECTS as readonly string[]).includes(t.effect as string)) e.push(`${w}.effect: unknown "${String(t.effect)}"`);
    const start = num(t.start, 0, 120, `${w}.start`, e);
    const end = num(t.end, 0, 120, `${w}.end`, e);
    if (end < start) e.push(`${w}: end comes before start`);
    let path: Vec[] | undefined;
    if (t.path !== undefined) {
      if (!Array.isArray(t.path) || t.path.length < 2 || t.path.length > 12) e.push(`${w}.path: 2–12 points`);
      else path = t.path.map((v, j) => vec(v, -200, 200, `${w}.path[${j}]`, e));
    }
    if (t.effect === "walk" && !path) e.push(`${w}: a walk needs a path`);
    tracks.push({ objectId, effect: t.effect as Effect, start, end, strength: num(t.strength, 0, 1, `${w}.strength`, e), ...(path ? { path } : {}) });
  }

  const hotspots: Hotspot[] = [];
  if (!Array.isArray(raw.hotspots) || raw.hotspots.length > 12) e.push("hotspots: up to 12");
  for (const [i, h] of (Array.isArray(raw.hotspots) ? raw.hotspots.slice(0, 12) : []).entries()) {
    const w = `hotspots[${i}]`;
    if (!isObj(h)) { e.push(`${w}: must be an object`); continue; }
    extra(h, HOT_KEYS, w, e);
    const objectId = typeof h.objectId === "string" ? h.objectId : "";
    if (!ids.has(objectId)) e.push(`${w}.objectId: no object "${objectId}"`);
    hotspots.push({ objectId, label: text(h.label, 1, 72, `${w}.label`, e), question: text(h.question, 1, 220, `${w}.question`, e) });
  }

  if (e.length) return { ok: false, errors: e.slice(0, 40) };
  return {
    ok: true,
    expanded,
    manifest: { version: "0.1", seed, title, userIntent, classification, context, sceneDuration, style, spawn, objects, walkPaths, tracks, hotspots },
  };
}

/** narration beside the manifest: short, plain, timed within the scene */
export function cleanNarration(raw: unknown, duration: number): Narration[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 10)
    .map((n) => ({
      at: typeof (n as { at?: unknown })?.at === "number" && Number.isFinite((n as { at: number }).at) ? Math.max(0, Math.min(duration - 2, (n as { at: number }).at)) : 0,
      text: typeof (n as { text?: unknown })?.text === "string" ? (n as { text: string }).text.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 500) : "",
    }))
    .filter((n) => n.text)
    .sort((a, b) => a.at - b.at);
}
