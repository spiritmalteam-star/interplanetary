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
  /* the alphabet (2026-12-16): a structure the Mirror designed itself (see forms), and a being of any body */
  "form", "being",
] as const;

/* THE ALPHABET OF VISUAL REALITY — the letters the Mirror composes new structures from (data only, every value bounded) */
export const SHAPES = ["block", "column", "sphere", "crystal", "ring", "arch", "shell", "spiral", "plane", "shard", "cloud", "strand", "lathe", "sweep", "extrude"] as const;
export type Shape = (typeof SHAPES)[number];
export const PATTERNS = ["plain", "courses", "facets", "grid", "flutes", "veins", "scales", "bands", "glyphs", "dots"] as const;
export type Pattern = (typeof PATTERNS)[number];
export const ARRANGEMENTS = ["line", "ring", "grid", "spiral", "scatter"] as const;
export type Arrangement = (typeof ARRANGEMENTS)[number];
export const BODIES = ["humanoid", "tall", "winged", "orb", "serpent", "quadruped", "tree", "crystal"] as const;
export type Body = (typeof BODIES)[number];
export const VARIANTS: Record<string, readonly string[]> = {
  terrain: ["dunes", "meadow", "rocky", "terraces", "crater", "glass", "ice"],
  tree: ["broad", "conifer", "palm", "bare", "cypress", "fungal", "crystal", "willow"],
  being: BODIES,
};
export const SKY_BODIES = ["moon", "sun", "planet", "ringed"] as const;
export type Kind = (typeof KINDS)[number];

export const MATERIALS = ["stone", "pearl", "silver", "gold", "fabric", "water", "foliage", "wood", "glass", "crystal", "light", "obsidian"] as const;
export type Material = (typeof MATERIALS)[number];

export const EFFECTS = ["echo", "materialize", "walk", "sway", "ripple", "float", "spin", "pulse"] as const;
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
  /** kind "form": which of the manifest's forms this places */
  form?: string;
  /** many of the same, arranged (instead of repeat) */
  arrange?: { pattern: Arrangement; count: number; radius: number; spacing: number; rise: number; turns: number };
  /** an exact colour for this object (over its material's) */
  color?: string;
  /** 0–1: how much light it carries */
  glow?: number;
  /** a named variant of its kind (terrain ground, tree form, a being's body) */
  variant?: string;
  /** figures and beings: 0 standing · 1 seated · 2 kneeling · 3 arms raised · 4 with a staff */
  pose?: number;
}

/** one letter of a form: a shape at a place in the form's own frame */
export interface Part {
  shape: Shape;
  at: Vec;
  size: Vec;
  rot: Vec; // yaw, pitch, roll in degrees
  material: Material;
  color?: string;
  pattern: Pattern;
  glow: number;
  sides: number; // 0 round, 3–12 faceted
  taper: number; // top size relative to the base (columns), 0 a point
  /** lathe: [radius, height] pairs from the base up · sweep: the cross-section [x, y] (a closed loop) · extrude: the outline [x, y] (closed) */
  profile?: [number, number][];
  /** sweep: the path the cross-section travels, [x, y, z] in the part's frame */
  path?: Vec[];
  /** block or extrude: true openings cut through the depth — doors (from the ground) and windows, square or arched */
  openings?: Opening[];
}
export interface Opening { x: number; y: number; w: number; h: number; arch: boolean }
/** a structure the Mirror designed: named, built once from parts, placed as often as it likes */
export interface Form { id: string; parts: Part[] }
export interface SkyBody { kind: (typeof SKY_BODIES)[number]; azimuth: number; elevation: number; size: number; color?: string }
export interface Sky { stars: number; nebula?: string; nebulaK: number; aurora?: string; bodies: SkyBody[] }

export interface Hotspot { objectId: string; label: string; question: string }
export interface Track { objectId: string; effect: Effect; start: number; end: number; strength: number; path?: Vec[] }

export interface Manifest {
  version: "0.1" | "0.2";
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
  /** 0.2: the Mirror's own structures */
  forms?: Form[];
  /** 0.2: the sky */
  sky?: Sky;
}

/** what the visitor reads and hears alongside the world (kept beside the manifest, not inside it) */
export interface Narration { at: number; text: string }

export interface LivingScene {
  manifest: Manifest;
  narration: Narration[];
  /** when the visitor's request could not be built as asked: the honest note shown on entry */
  note?: string;
  /**
   * where it came from, said honestly: "composed" by the Mirror for this visitor; a "simplified" preview raised from the
   * conversation's words without the Mirror (only when the visitor chose it); or a named "sample" from the library
   */
  origin: "composed" | "simplified" | "sample";
  /** what the Mirror asked for that this engine could not build, named (never silently swapped for something else) */
  unsupported?: string[];
  /**
   * a photographic memory (Route A): the scene painted as one establishing photograph and views turned from it, lifted
   * into ghostly matter by their depth. `later` brings views still being painted (in memory only, never stored).
   */
  photo?: { shots: PhotoShot[]; later?: AsyncIterable<PhotoShot> };
}

/** one photograph of a photographic memory: where the camera looked from the arrival (radians, 0 = ahead, positive turns left) and its field of view */
export interface PhotoShot {
  src: string; yaw: number; hfov: number;
  /** where the photograph was taken, relative to the arrival ([x, z] metres); a second standing point lies ahead */
  at?: [number, number];
  /** its share of the device's matter budget (the master and the next standing point get more) */
  weight?: number;
}

/** the largest scene the compiler accepts (after repeats are expanded) */
export const MAX_EXPANDED = 360;

type Errs = string[];

const TOP_KEYS = ["version", "seed", "title", "userIntent", "classification", "context", "sceneDuration", "style", "spawn", "objects", "walkPaths", "tracks", "hotspots", "forms", "sky"];
const STYLE_KEYS = ["background", "palette", "translucency", "echoIntensity", "ambient"];
const OBJ_KEYS = ["id", "kind", "position", "size", "yawDeg", "material", "detail", "repeat", "form", "arrange", "color", "glow", "variant", "pose"];
const PART_KEYS = ["shape", "at", "size", "rot", "material", "color", "pattern", "glow", "sides", "taper", "profile", "path", "openings"];
const ARR_KEYS = ["pattern", "count", "radius", "spacing", "rise", "turns"];
const SKY_KEYS = ["stars", "nebula", "nebulaK", "aurora", "bodies"];
const BODY_KEYS = ["kind", "azimuth", "elevation", "size", "color"];
/** the most parts drawn in one scene (form parts × placements) */
export const MAX_PARTS = 2400;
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
/** the data a lathe, sweep or extrude carries — each list bounded, each value finite, required where the shape needs it */
function shapeData(pt: Record<string, unknown>, pw: string, e: Errs): Pick<Part, "profile" | "path" | "openings"> {
  const out: Pick<Part, "profile" | "path" | "openings"> = {};
  const shape = pt.shape as string;
  const pairs = (v: unknown, lo: number, hi: number, min: number, max: number, where: string): [number, number][] | undefined => {
    if (!Array.isArray(v) || v.length < min || v.length > max) { e.push(`${where}: ${min}–${max} points`); return undefined; }
    return v.map((q, k) => {
      if (!Array.isArray(q) || q.length !== 2) { e.push(`${where}[${k}]: must be [a, b]`); return [0, 0] as [number, number]; }
      return [num(q[0], lo, hi, `${where}[${k}][0]`, e), num(q[1], lo, hi, `${where}[${k}][1]`, e)] as [number, number];
    });
  };
  if (shape === "lathe") {
    const p = pairs(pt.profile, 0, 32, 2, 24, `${pw}.profile`);
    if (p) {
      for (let k = 1; k < p.length; k++) if (p[k][1] < p[k - 1][1] - 1e-6) { e.push(`${pw}.profile: heights must rise from the base up`); break; }
      out.profile = p;
    }
  } else if (shape === "sweep") {
    if (pt.profile !== undefined) {
      const p = pairs(pt.profile, -16, 16, 3, 24, `${pw}.profile`);
      if (p) out.profile = p;
    }
    if (!Array.isArray(pt.path) || pt.path.length < 2 || pt.path.length > 16) e.push(`${pw}.path: 2–16 points`);
    else {
      out.path = pt.path.map((v, k) => vec(v, -60, 60, `${pw}.path[${k}]`, e));
      for (let k = 1; k < out.path.length; k++) if (Math.hypot(out.path[k][0] - out.path[k - 1][0], out.path[k][1] - out.path[k - 1][1], out.path[k][2] - out.path[k - 1][2]) < 1e-3) { e.push(`${pw}.path: two points in the same place`); break; }
    }
  } else if (shape === "extrude") {
    const p = pairs(pt.profile, -60, 60, 3, 24, `${pw}.profile`);
    if (p) {
      let area = 0;
      for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
      if (Math.abs(area) / 2 < 1e-3) e.push(`${pw}.profile: the outline encloses no area`);
      out.profile = p;
    }
  } else if (pt.profile !== undefined || pt.path !== undefined) e.push(`${pw}: profile and path belong to lathe, sweep and extrude`);
  if (pt.openings !== undefined) {
    if (shape !== "block" && shape !== "extrude") e.push(`${pw}.openings: only blocks and extrusions have openings`);
    else if (!Array.isArray(pt.openings) || pt.openings.length > 8) e.push(`${pw}.openings: up to 8`);
    else {
      out.openings = pt.openings.map((o, k) => {
        const ow = `${pw}.openings[${k}]`;
        if (!isObj(o)) { e.push(`${ow}: must be an object`); return { x: 0, y: 0, w: 1, h: 1, arch: false }; }
        extra(o, ["x", "y", "w", "h", "arch"], ow, e);
        return { x: num(o.x, -60, 60, `${ow}.x`, e), y: num(o.y, 0, 60, `${ow}.y`, e), w: num(o.w, 0.1, 40, `${ow}.w`, e), h: num(o.h, 0.1, 40, `${ow}.h`, e), arch: o.arch === true };
      });
    }
  }
  return out;
}

export function validateManifest(raw: unknown): ValidateResult {
  const e: Errs = [];
  if (!isObj(raw)) return { ok: false, errors: ["the manifest must be an object"] };
  extra(raw, TOP_KEYS, "manifest", e);
  if (raw.version !== "0.1" && raw.version !== "0.2") e.push('version: must be "0.1" or "0.2"');
  const v2 = raw.version === "0.2";
  if (!v2) for (const k of ["forms", "sky"]) if (raw[k] !== undefined) e.push(`${k}: needs version "0.2"`);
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

  /* the Mirror's own structures: letters of the alphabet, every value bounded */
  const forms: Form[] = [];
  const formParts = new Map<string, number>();
  if (raw.forms !== undefined) {
    if (!Array.isArray(raw.forms) || raw.forms.length > 24) e.push("forms: up to 24 forms");
    for (const [i, f] of (Array.isArray(raw.forms) ? raw.forms.slice(0, 24) : []).entries()) {
      const w = `forms[${i}]`;
      if (!isObj(f)) { e.push(`${w}: must be an object`); continue; }
      extra(f, ["id", "parts"], w, e);
      const id = typeof f.id === "string" && ID.test(f.id) ? f.id : (e.push(`${w}.id: lowercase letters, digits, - or _ (≤40)`), `f${i}`);
      if (formParts.has(id)) e.push(`${w}.id: "${id}" is used twice`);
      if (!Array.isArray(f.parts) || f.parts.length < 1 || f.parts.length > 24) e.push(`${w}.parts: 1–24 parts`);
      const parts: Part[] = [];
      for (const [j, pt] of (Array.isArray(f.parts) ? f.parts.slice(0, 24) : []).entries()) {
        const pw = `${w}.parts[${j}]`;
        if (!isObj(pt)) { e.push(`${pw}: must be an object`); continue; }
        extra(pt, PART_KEYS, pw, e);
        if (!(SHAPES as readonly string[]).includes(pt.shape as string)) e.push(`${pw}.shape: "${String(pt.shape)}" is not a letter of the alphabet`);
        const material = pt.material === undefined ? "pearl" : (MATERIALS as readonly string[]).includes(pt.material as string) ? (pt.material as Material) : (e.push(`${pw}.material: unknown "${String(pt.material)}"`), "pearl");
        const pattern = pt.pattern === undefined ? "plain" : (PATTERNS as readonly string[]).includes(pt.pattern as string) ? (pt.pattern as Pattern) : (e.push(`${pw}.pattern: unknown "${String(pt.pattern)}"`), "plain");
        if (pt.color !== undefined && !(typeof pt.color === "string" && HEX.test(pt.color))) e.push(`${pw}.color: must be #rrggbb`);
        parts.push({
          shape: pt.shape as Shape,
          at: vec(pt.at, -60, 60, `${pw}.at`, e),
          size: vec(pt.size, 0.02, 60, `${pw}.size`, e),
          rot: pt.rot === undefined ? [0, 0, 0] : vec(pt.rot, -360, 360, `${pw}.rot`, e),
          material,
          ...(typeof pt.color === "string" && HEX.test(pt.color) ? { color: pt.color } : {}),
          pattern,
          glow: pt.glow === undefined ? 0 : num(pt.glow, 0, 1, `${pw}.glow`, e),
          sides: pt.sides === undefined ? 0 : num(pt.sides, 0, 12, `${pw}.sides`, e, true),
          taper: pt.taper === undefined ? 1 : num(pt.taper, 0, 2, `${pw}.taper`, e),
          ...shapeData(pt, pw, e),
        });
      }
      formParts.set(id, parts.length);
      forms.push({ id, parts });
    }
  }

  let sky: Sky | undefined;
  if (raw.sky !== undefined) {
    if (!isObj(raw.sky)) e.push("sky: must be an object");
    else {
      const k = raw.sky;
      extra(k, SKY_KEYS, "sky", e);
      for (const c of ["nebula", "aurora"] as const) if (k[c] !== undefined && !(typeof k[c] === "string" && HEX.test(k[c] as string))) e.push(`sky.${c}: must be #rrggbb`);
      const bodies: SkyBody[] = [];
      if (k.bodies !== undefined && (!Array.isArray(k.bodies) || k.bodies.length > 5)) e.push("sky.bodies: up to 5");
      for (const [i, b] of (Array.isArray(k.bodies) ? k.bodies.slice(0, 5) : []).entries()) {
        const bw = `sky.bodies[${i}]`;
        if (!isObj(b)) { e.push(`${bw}: must be an object`); continue; }
        extra(b, BODY_KEYS, bw, e);
        if (!(SKY_BODIES as readonly string[]).includes(b.kind as string)) e.push(`${bw}.kind: unknown "${String(b.kind)}"`);
        if (b.color !== undefined && !(typeof b.color === "string" && HEX.test(b.color))) e.push(`${bw}.color: must be #rrggbb`);
        bodies.push({ kind: b.kind as SkyBody["kind"], azimuth: num(b.azimuth, -180, 180, `${bw}.azimuth`, e), elevation: num(b.elevation, 0, 80, `${bw}.elevation`, e), size: num(b.size, 1, 40, `${bw}.size`, e), ...(typeof b.color === "string" && HEX.test(b.color) ? { color: b.color } : {}) });
      }
      sky = {
        stars: k.stars === undefined ? 0.5 : num(k.stars, 0, 1, "sky.stars", e),
        ...(typeof k.nebula === "string" && HEX.test(k.nebula) ? { nebula: k.nebula } : {}),
        nebulaK: k.nebulaK === undefined ? 0.5 : num(k.nebulaK, 0, 1, "sky.nebulaK", e),
        ...(typeof k.aurora === "string" && HEX.test(k.aurora) ? { aurora: k.aurora } : {}),
        bodies,
      };
    }
  }

  const objects: SceneObject[] = [];
  const ids = new Set<string>();
  let expanded = 0;
  let partsDrawn = 0;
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
    /* the 0.2 letters an object may carry */
    const newer = ["form", "arrange", "color", "glow", "variant", "pose"].filter((k) => o[k] !== undefined);
    if (newer.length && !v2) e.push(`${w}: ${newer.join(", ")} need version "0.2"`);
    let arrange: SceneObject["arrange"];
    if (o.arrange !== undefined) {
      if (repeat) e.push(`${w}: repeat or arrange, not both`);
      if (!isObj(o.arrange)) e.push(`${w}.arrange: must be an object`);
      else {
        const a = o.arrange;
        extra(a, ARR_KEYS, `${w}.arrange`, e);
        if (!(ARRANGEMENTS as readonly string[]).includes(a.pattern as string)) e.push(`${w}.arrange.pattern: unknown "${String(a.pattern)}"`);
        arrange = {
          pattern: a.pattern as Arrangement,
          count: num(a.count, 1, 48, `${w}.arrange.count`, e, true),
          radius: a.radius === undefined ? 8 : num(a.radius, 0, 80, `${w}.arrange.radius`, e),
          spacing: a.spacing === undefined ? 3 : num(a.spacing, 0.3, 40, `${w}.arrange.spacing`, e),
          rise: a.rise === undefined ? 0 : num(a.rise, -10, 10, `${w}.arrange.rise`, e),
          turns: a.turns === undefined ? 1 : num(a.turns, 0, 6, `${w}.arrange.turns`, e),
        };
      }
    }
    const count = arrange?.count ?? repeat?.count ?? 1;
    if (o.kind === "form") {
      if (typeof o.form !== "string" || !formParts.has(o.form)) e.push(`${w}.form: no form "${String(o.form)}"`);
      else partsDrawn += (formParts.get(o.form) ?? 0) * count;
    } else if (o.form !== undefined) e.push(`${w}.form: only for kind "form"`);
    if (o.color !== undefined && !(typeof o.color === "string" && HEX.test(o.color))) e.push(`${w}.color: must be #rrggbb`);
    if (o.variant !== undefined) {
      const allowed = VARIANTS[o.kind as string];
      if (!allowed || !allowed.includes(o.variant as string)) e.push(`${w}.variant: "${String(o.variant)}" is not a variant of ${String(o.kind)}`);
    }
    expanded += count;
    objects.push({
      id,
      kind: o.kind as Kind,
      position: vec(o.position, -200, 200, `${w}.position`, e),
      size: vec(o.size, 0.01, 100, `${w}.size`, e),
      yawDeg: num(o.yawDeg, -360, 360, `${w}.yawDeg`, e),
      material: o.material as Material,
      detail: num(o.detail, 1, 5, `${w}.detail`, e, true),
      ...(repeat ? { repeat } : {}),
      ...(arrange ? { arrange } : {}),
      ...(typeof o.form === "string" ? { form: o.form } : {}),
      ...(typeof o.color === "string" && HEX.test(o.color) ? { color: o.color } : {}),
      ...(o.glow !== undefined ? { glow: num(o.glow, 0, 1, `${w}.glow`, e) } : {}),
      ...(typeof o.variant === "string" ? { variant: o.variant } : {}),
      ...(o.pose !== undefined ? { pose: num(o.pose, 0, 4, `${w}.pose`, e, true) } : {}),
    });
  }
  if (expanded > MAX_EXPANDED) e.push(`objects: ${expanded} after repeats — at most ${MAX_EXPANDED}`);
  if (partsDrawn > MAX_PARTS) e.push(`forms: ${partsDrawn} parts placed — at most ${MAX_PARTS}`);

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
    manifest: { version: v2 ? "0.2" : "0.1", seed, title, userIntent, classification, context, sceneDuration, style, spawn, objects, walkPaths, tracks, hotspots, ...(v2 && forms.length ? { forms } : {}), ...(v2 && sky ? { sky } : {}) },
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
