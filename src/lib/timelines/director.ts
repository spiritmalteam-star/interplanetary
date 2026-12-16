/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — THE DIRECTOR (2026-12-16).                         */
/*                                                                     */
/*  The Mirror no longer writes the whole world (slow, often refused). */
/*  It writes a short STORY PLAN — where (setting), when (era, time of */
/*  day), what stands there (landmarks), who is there and what they    */
/*  do (people) — and this director stages it as a manifest with the   */
/*  house's own generators: a different ground, sky, layout and crowd  */
/*  for every story. Deterministic for a plan and seed; the result     */
/*  still passes the strict gate.                                      */
/* ------------------------------------------------------------------ */

import { ARRANGEMENTS, BODIES, CLASSIFICATIONS, validateManifest, type Body, type Classification, type Form, type Manifest, type Material, type Narration, type SceneObject, type Sky, type Track, type Hotspot, type Vec } from "./manifest.ts";
import { terrainForm, terrainLocalHeight, type TerrainVariant } from "./landscape.ts";
import { rng, type Rng } from "./rng.ts";

export const SETTINGS = ["desert", "coast", "island", "forest", "mountains", "river", "plains", "city", "temple", "village", "ruins", "cosmic"] as const;
export const ERAS = ["ancient", "classical", "eastern", "medieval", "tribal", "modern", "future", "timeless"] as const;
export const TIMES = ["dawn", "day", "dusk", "night"] as const;
export const MOODS = ["serene", "solemn", "joyful", "mysterious", "tense", "sacred"] as const;
export const LANDMARKS = [
  "temple", "palace", "pyramid", "ziggurat", "obelisk", "tower", "lighthouse", "dome", "gate", "bridge", "ship", "camp", "houses", "market",
  "statue", "altar", "stone-circle", "fire", "great-tree", "grove", "well", "wall", "stairs", "garden", "colonnade", "library",
] as const;
export const ACTIVITIES = ["walking", "procession", "gathered", "seated", "kneeling", "praying", "working", "celebrating", "standing", "watching", "journeying"] as const;

export type Setting = (typeof SETTINGS)[number];
export type Era = (typeof ERAS)[number];
export type TimeOfDay = (typeof TIMES)[number];
export type Mood = (typeof MOODS)[number];
export type LandmarkType = (typeof LANDMARKS)[number];
export type Activity = (typeof ACTIVITIES)[number];

/** where and how a structure the Mirror designed stands */
export interface Placement {
  form: string;
  scale: Vec;
  arrange?: SceneObject["arrange"];
  motion?: "float" | "spin" | "pulse" | "sway";
  motionK: number;
  color?: string;
  glow?: number;
  lift: number;
  material: Material;
}
export const GROUNDS = ["dunes", "meadow", "rocky", "terraces", "crater", "glass", "ice"] as const;
export const WATERS = ["none", "sea", "river", "lake"] as const;
const MOTIONS = ["float", "spin", "pulse", "sway"] as const;

export interface StoryPlan {
  title: string;
  userIntent: string;
  classification: Classification;
  context: string;
  setting: Setting;
  era: Era;
  time: TimeOfDay;
  mood: Mood;
  landmarks: { type: LandmarkType | "form"; label: string; question: string; place?: Placement }[];
  people: { role: string; count: number; activity: Activity; near: number; question: string; body?: Body; color?: string; glow?: number; height?: number }[];
  narration: Narration[];
  note?: string;
  /** the Mirror as architect: its own structures, its own ground, its own sky and colours */
  forms?: Form[];
  /** what the Mirror asked for that has no word here yet */
  unsupported?: string[];
  ground?: { variant: TerrainVariant; relief: number; color?: string; water: (typeof WATERS)[number] };
  sky?: Sky;
  palette?: { background?: string; colors: string[] };
}

const HEXC = /^#[0-9a-fA-F]{6}$/;
const hexOr = (v: unknown): string | undefined => (typeof v === "string" && HEXC.test(v) ? v : undefined);
const numIn = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);

/** a manifest around one thing, for checking it alone (a form, a sky) */
const probe = (extra: Partial<Manifest> & Record<string, unknown>) => ({
  version: "0.2", seed: 1, title: "probe", userIntent: "probe", classification: "symbolic-imagined", context: "probe", sceneDuration: 60,
  style: { background: "#080A0F", palette: ["#FFFFFF", "#FFFFFF", "#FFFFFF"], translucency: 0, echoIntensity: 0, ambient: 0.5 },
  spawn: [0, 1.65, 0], objects: [{ id: "o", kind: "floor", position: [0, 0, 0], size: [2, 0.2, 2], yawDeg: 0, material: "stone", detail: 1 }],
  walkPaths: [], tracks: [], hotspots: [], ...extra,
});

/** each form the Mirror designed, checked alone by the strict gate: the good ones are kept, a broken one never costs the whole world */
export function cleanForms(raw: unknown): Form[] {
  if (!Array.isArray(raw)) return [];
  const out: Form[] = [];
  for (const f of raw.slice(0, 16)) {
    if (!isObj(f) || typeof f.id !== "string") continue;
    const id = f.id.toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^[^a-z]+/, "f").slice(0, 40);
    if (out.some((x) => x.id === id)) continue;
    const cand = { id, parts: Array.isArray(f.parts) ? f.parts.slice(0, 16) : [] };
    const v = validateManifest(probe({ forms: [cand] as unknown as Form[], objects: [{ id: "o", kind: "form", form: id, position: [0, 0, 0], size: [1, 1, 1], yawDeg: 0, material: "pearl", detail: 1 }] as unknown as SceneObject[] }));
    if (v.ok && v.manifest.forms?.[0]) out.push(v.manifest.forms[0]);
  }
  return out;
}

function cleanSky(raw: unknown): Sky | undefined {
  if (!isObj(raw)) return undefined;
  const cand = {
    stars: numIn(raw.stars, 0, 1, 0.5),
    ...(hexOr(raw.nebula) ? { nebula: hexOr(raw.nebula) } : {}),
    nebulaK: numIn(raw.nebulaK, 0, 1, 0.5),
    ...(hexOr(raw.aurora) ? { aurora: hexOr(raw.aurora) } : {}),
    bodies: (Array.isArray(raw.bodies) ? raw.bodies : []).filter(isObj).slice(0, 5).map((b) => ({
      kind: ["moon", "sun", "planet", "ringed"].includes(b.kind as string) ? b.kind : "moon",
      azimuth: numIn(b.azimuth, -180, 180, 0), elevation: numIn(b.elevation, 0, 80, 25), size: numIn(b.size, 1, 40, 10),
      ...(hexOr(b.color) ? { color: hexOr(b.color) } : {}),
    })),
  };
  const v = validateManifest(probe({ sky: cand as Sky }));
  return v.ok ? v.manifest.sky : undefined;
}

/* ---------------- the plan's own gate: anything unknown becomes a sensible default, text is cleaned ---------------- */

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const oneOf = <T extends string>(v: unknown, list: readonly T[], dflt: T): T => {
  const s = typeof v === "string" ? v.toLowerCase().trim().replace(/[\s_]+/g, "-") : "";
  return (list as readonly string[]).includes(s) ? (s as T) : dflt;
};
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function cleanPlan(raw: unknown, fallbackIntent = ""): StoryPlan | null {
  if (!isObj(raw)) return null;
  const unsupported: string[] = [];
  const forms = cleanForms(raw.forms);
  const formIds = new Set(forms.map((f) => f.id));
  for (const f of Array.isArray(raw.forms) ? raw.forms.slice(0, 16) : []) {
    const id = isObj(f) && typeof f.id === "string" ? f.id.toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^[^a-z]+/, "f").slice(0, 40) : "";
    if (id && !formIds.has(id)) unsupported.push(`form "${id}"`);
  }
  const landmarks: StoryPlan["landmarks"] = (Array.isArray(raw.landmarks) ? raw.landmarks : [])
    .filter(isObj)
    .slice(0, 8)
    .flatMap((l): StoryPlan["landmarks"] => {
      const label = clean(l.label, 60) || "A place in the memory";
      const question = clean(l.question, 200);
      const formId = typeof l.form === "string" ? l.form.toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^[^a-z]+/, "f").slice(0, 40) : "";
      if (formIds.has(formId)) {
        const sc = l.scale;
        const scale: Vec = Array.isArray(sc) && sc.length === 3 ? (sc.map((x) => numIn(x, 0.1, 20, 1)) as Vec) : ([numIn(sc, 0.1, 20, 1), numIn(sc, 0.1, 20, 1), numIn(sc, 0.1, 20, 1)] as Vec);
        const a = isObj(l.arrange) && (ARRANGEMENTS as readonly string[]).includes(l.arrange.pattern as string)
          ? { pattern: l.arrange.pattern as NonNullable<SceneObject["arrange"]>["pattern"], count: Math.round(numIn(l.arrange.count, 1, 24, 6)), radius: numIn(l.arrange.radius, 0, 40, 8), spacing: numIn(l.arrange.spacing, 0.3, 20, 3), rise: numIn(l.arrange.rise, -10, 10, 0), turns: numIn(l.arrange.turns, 0, 6, 1) }
          : undefined;
        const motion = (MOTIONS as readonly string[]).includes(l.motion as string) ? (l.motion as Placement["motion"]) : undefined;
        return [{ type: "form", label, question, place: {
          form: formId, scale, ...(a ? { arrange: a } : {}), ...(motion ? { motion } : {}), motionK: numIn(l.motionK, 0, 1, 0.6),
          ...(hexOr(l.color) ? { color: hexOr(l.color) } : {}), ...(typeof l.glow === "number" ? { glow: numIn(l.glow, 0, 1, 0) } : {}),
          lift: numIn(l.lift, 0, 40, 0), material: "pearl",
        } }];
      }
      // a place this engine has no word for is named as unsupported — never quietly turned into a temple
      const t = typeof l.type === "string" ? l.type.toLowerCase().trim().replace(/[\s_]+/g, "-") : "";
      if ((LANDMARKS as readonly string[]).includes(t)) return [{ type: t as LandmarkType, label, question }];
      unsupported.push(clean(l.type ?? l.form ?? label, 40) || label);
      return [];
    })
    .slice(0, 6);
  if (!landmarks.length) return null;
  const people = (Array.isArray(raw.people) ? raw.people : [])
    .filter(isObj)
    .slice(0, 5)
    .map((p) => ({
      role: clean(p.role, 40) || "people",
      count: Math.max(1, Math.min(16, Math.round(Number(p.count) || 3))),
      activity: oneOf(p.activity, ACTIVITIES, "standing"),
      near: Number.isInteger(p.near) && (p.near as number) >= 0 && (p.near as number) < landmarks.length ? (p.near as number) : 0,
      question: clean(p.question, 200),
      ...((BODIES as readonly string[]).includes(p.body as string) ? { body: p.body as Body } : {}),
      ...(hexOr(p.color) ? { color: hexOr(p.color) } : {}),
      ...(typeof p.glow === "number" ? { glow: numIn(p.glow, 0, 1, 0) } : {}),
      ...(typeof p.height === "number" ? { height: numIn(p.height, 0.4, 12, 1.72) } : {}),
    }));
  const narration = (Array.isArray(raw.narration) ? raw.narration : [])
    .filter(isObj)
    .slice(0, 6)
    .map((n) => ({ at: Math.max(0, Math.min(55, Number(n.at) || 0)), text: clean(n.text, 400) }))
    .filter((n) => n.text)
    .sort((a, b) => a.at - b.at);
  const title = clean(raw.title, 90) || landmarks[0].label;
  const g = isObj(raw.ground) ? raw.ground : null;
  const sky = cleanSky(raw.sky);
  const pal = isObj(raw.palette) ? raw.palette : null;
  const colors = pal && Array.isArray(pal.colors) ? pal.colors.map(hexOr).filter((c): c is string => !!c).slice(0, 6) : [];
  return {
    title,
    userIntent: clean(raw.userIntent, 350) || clean(fallbackIntent, 350) || title,
    classification: oneOf(raw.classification, CLASSIFICATIONS, "symbolic-imagined"),
    context: clean(raw.context, 480) || "An imagined scene composed from the conversation — not a record of what happened.",
    setting: oneOf(raw.setting, SETTINGS, "plains"),
    era: oneOf(raw.era, ERAS, "timeless"),
    time: oneOf(raw.time, TIMES, "dusk"),
    mood: oneOf(raw.mood, MOODS, "serene"),
    landmarks,
    people,
    narration,
    ...(clean(raw.note, 300) ? { note: clean(raw.note, 300) } : {}),
    ...(forms.length ? { forms } : {}),
    ...(unsupported.length ? { unsupported: [...new Set(unsupported)].slice(0, 6) } : {}),
    ...(g ? { ground: { variant: oneOf(g.variant, GROUNDS, "meadow"), relief: numIn(g.relief, 0, 10, 3), ...(hexOr(g.color) ? { color: hexOr(g.color) } : {}), water: oneOf(g.water, WATERS, "none") } } : {}),
    ...(sky ? { sky } : {}),
    ...(colors.length >= 3 || hexOr(pal?.background) ? { palette: { ...(hexOr(pal?.background) ? { background: hexOr(pal?.background) } : {}), colors: colors.length >= 3 ? colors : [] } } : {}),
  };
}

/* ---------------- a plan without the Mirror: read the words themselves (when the model cannot answer) ---------------- */

const WORDS: [RegExp, Partial<{ setting: Setting; era: Era; time: TimeOfDay; landmark: LandmarkType }>][] = [
  [/\b(desert|dune|sahara|sand|egypt|nile|pharaoh|giza|oasis|caravan|bedouin)/i, { setting: "desert" }],
  [/\b(island|atlantis|lemuria|archipelago|atoll)/i, { setting: "island" }],
  [/\b(sea|ocean|harbou?r|port|coast|shore|beach|fleet|sail)/i, { setting: "coast" }],
  [/\b(forest|wood(s|land)|grove|druid|celtic|jungle|amazon)/i, { setting: "forest" }],
  [/\b(mountain|himalaya|tibet|peak|summit|andes|alps|olympus|sinai)/i, { setting: "mountains" }],
  [/\b(river|ganges|euphrates|tigris|jordan|delta|valley)/i, { setting: "river" }],
  [/\b(city|metropolis|babylon|rome|athens|jerusalem|street|empire)/i, { setting: "city" }],
  [/\b(village|tribe|settlement|hamlet|farm)/i, { setting: "village" }],
  [/\b(ruin|lost|forgotten|fallen|abandoned)/i, { setting: "ruins" }],
  [/\b(star|cosmos|cosmic|galax|astral|heaven|celestial|pleiad|sirius|orion|universe|light ?being|angel)/i, { setting: "cosmic" }],
  [/\b(steppe|plain|prairie|savanna|field)/i, { setting: "plains" }],
  [/\b(sanctuary|cathedral|church|mosque|monastery|inner temple|hall of records)/i, { setting: "temple" }],
  [/\b(egypt|pharaoh|sumer|mesopotamia|babylon|atlant|ancient)/i, { era: "ancient" }],
  [/\b(greek|greece|roman|rome|athens|classical)/i, { era: "classical" }],
  [/\b(india|china|tibet|japan|persia|buddh|hindu|eastern|vedic)/i, { era: "eastern" }],
  [/\b(medieval|knight|castle|crusade|middle ages)/i, { era: "medieval" }],
  [/\b(shaman|tribal|native|aborigin|ancestor)/i, { era: "tribal" }],
  [/\b(future|2[1-9]\d\d|tomorrow|possible futures)/i, { era: "future" }],
  [/\b(night|moon|stars)/i, { time: "night" }],
  [/\b(dawn|sunrise|morning)/i, { time: "dawn" }],
  [/\b(pyramid)/i, { landmark: "pyramid" }],
  [/\b(ziggurat)/i, { landmark: "ziggurat" }],
  [/\b(obelisk)/i, { landmark: "obelisk" }],
  [/\b(temple|shrine)/i, { landmark: "temple" }],
  [/\b(palace|court|throne)/i, { landmark: "palace" }],
  [/\b(library|records|scroll)/i, { landmark: "library" }],
  [/\b(ship|boat|vessel|ark)/i, { landmark: "ship" }],
  [/\b(fire|flame|hearth)/i, { landmark: "fire" }],
  [/\b(tree of life|sacred tree|great tree|world tree)/i, { landmark: "great-tree" }],
  [/\b(stone circle|stonehenge|megalith)/i, { landmark: "stone-circle" }],
  [/\b(statue|colossus|idol)/i, { landmark: "statue" }],
  [/\b(altar|offering|ritual)/i, { landmark: "altar" }],
  [/\b(tower|spire)/i, { landmark: "tower" }],
  [/\b(gate|portal|door)/i, { landmark: "gate" }],
  [/\b(market|bazaar|trade)/i, { landmark: "market" }],
  [/\b(camp|tent|nomad)/i, { landmark: "camp" }],
  [/\b(bridge)/i, { landmark: "bridge" }],
];

export function planFromWords(text: string, title = "A living memory"): StoryPlan {
  const pick: Partial<{ setting: Setting; era: Era; time: TimeOfDay }> = {};
  const lms: LandmarkType[] = [];
  for (const [re, v] of WORDS) {
    if (!re.test(text)) continue;
    if (v.setting && !pick.setting) pick.setting = v.setting;
    if (v.era && !pick.era) pick.era = v.era;
    if (v.time && !pick.time) pick.time = v.time;
    if (v.landmark && !lms.includes(v.landmark) && lms.length < 4) lms.push(v.landmark);
  }
  const setting = pick.setting ?? "plains";
  const base: Record<Setting, LandmarkType[]> = {
    desert: ["pyramid", "camp", "obelisk"], coast: ["lighthouse", "ship", "houses"], island: ["temple", "grove", "fire"], forest: ["great-tree", "stone-circle", "fire"],
    mountains: ["temple", "stairs", "fire"], river: ["bridge", "houses", "garden"], plains: ["camp", "fire", "stone-circle"], city: ["palace", "market", "tower"],
    temple: ["temple", "colonnade", "altar"], village: ["houses", "fire", "well"], ruins: ["colonnade", "gate", "statue"], cosmic: ["temple", "tower", "statue"],
  };
  for (const l of base[setting]) if (lms.length < 3 && !lms.includes(l)) lms.push(l);
  const people: StoryPlan["people"] = /\b(people|crowd|priest|monk|king|queen|tribe|elders|pilgrim|traveller|worshipp|dancer|child|family|council)/i.test(text)
    ? [{ role: "people of the memory", count: 6, activity: /\b(pray|worship|ritual)/i.test(text) ? "praying" : /\b(pilgrim|journey|travel|walk)/i.test(text) ? "procession" : "gathered", near: 0, question: "" }]
    : [{ role: "a figure of the memory", count: 2, activity: "walking", near: 0, question: "" }];
  return {
    title: title.slice(0, 90),
    userIntent: text.replace(/\s+/g, " ").trim().slice(0, 340) || title,
    classification: pick.era === "future" ? "speculative-future" : "symbolic-imagined",
    context: "An imagined scene raised from the words of the conversation — symbolic, not a record of what happened.",
    setting,
    era: pick.era ?? "timeless",
    time: pick.time ?? "dusk",
    mood: "serene",
    landmarks: lms.map((type) => ({ type, label: type.replace("-", " ").replace(/^./, (c) => c.toUpperCase()), question: "" })),
    people,
    narration: [],
  };
}

/* ---------------- staging ---------------- */

type RGBHex = string;
const PALETTES: Record<TimeOfDay, { bg: RGBHex; pearl: RGBHex; gold: RGBHex; cool: RGBHex; deep: RGBHex; ambient: number }> = {
  dawn: { bg: "#0C0B12", pearl: "#F1E6DA", gold: "#E8B98A", cool: "#B9B6D6", deep: "#4F5A47", ambient: 0.45 },
  day: { bg: "#0A0E14", pearl: "#EEF0EA", gold: "#DCC38F", cool: "#B8CAD8", deep: "#56684C", ambient: 0.58 },
  dusk: { bg: "#110B0D", pearl: "#F0DCC8", gold: "#E3A86A", cool: "#A9A4C8", deep: "#4E5A40", ambient: 0.42 },
  night: { bg: "#06080D", pearl: "#DDE3EE", gold: "#CDB27E", cool: "#8FA4C4", deep: "#3A4A45", ambient: 0.3 },
};

interface Surface { kind: "terrain" | "floor"; x: number; z: number; w: number; d: number; y: number; relief: number; material: Material; variant?: TerrainVariant }

class Stage {
  objects: SceneObject[] = [];
  tracks: Track[] = [];
  hotspots: Hotspot[] = [];
  walkPaths: Vec[][] = [];
  surfaces: Surface[] = [];
  expanded = 0;
  figures = 0;
  readonly r: Rng;
  readonly seed: number;
  private ids = new Set<string>();
  constructor(seed: number) {
    this.seed = seed;
    this.r = rng(seed);
  }
  /** the ground height at (x, z): the highest floor or terrain there (0 if none) */
  ground(x: number, z: number): number {
    let best = 0;
    for (const s of this.surfaces) {
      if (Math.abs(x - s.x) > s.w / 2 || Math.abs(z - s.z) > s.d / 2) continue;
      const y = s.kind === "floor" ? s.y : s.y + terrainLocalHeight(s.variant ?? terrainForm(s.material), this.seed, s.w, s.relief, s.d, x - s.x, z - s.z);
      best = Math.max(best, y);
    }
    return best;
  }
  id(base: string): string {
    let id = base.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 34) || "o";
    let i = 2;
    while (this.ids.has(id)) id = `${base.slice(0, 32)}-${i++}`;
    this.ids.add(id);
    return id;
  }
  room(count = 1): boolean {
    return this.objects.length < 78 && this.expanded + count <= 350;
  }
  add(o: Omit<SceneObject, "id"> & { id?: string }): string | null {
    const n = o.repeat?.count ?? 1;
    if (!this.room(n)) return null;
    const id = this.id(o.id ?? o.kind);
    const r2 = (v: number) => Math.round(v * 100) / 100;
    this.objects.push({
      ...o,
      id,
      position: o.position.map(r2) as Vec,
      size: o.size.map((v) => Math.max(0.02, Math.min(100, r2(v)))) as Vec,
      yawDeg: Number.isFinite(o.yawDeg) ? Math.round((((o.yawDeg % 360) + 540) % 360) - 180) : 0,
      detail: Math.max(1, Math.min(5, Math.round(o.detail))),
      ...(o.repeat ? { repeat: { count: o.repeat.count, step: o.repeat.step.map(r2) as Vec } } : {}),
    });
    this.expanded += n;
    return id;
  }
  /** an object standing on the ground at (x, z) */
  place(kind: SceneObject["kind"], x: number, z: number, size: Vec, material: Material, opts: { yaw?: number; detail?: number; lift?: number; id?: string; repeat?: { count: number; step: Vec } } = {}): string | null {
    // a broad footing settles to the lowest ground under it (half-buried in a dune, never floating over a hollow)
    let g = this.ground(x, z);
    if (Math.max(size[0], size[2]) > 3 && kind !== "figure") {
      const hw = size[0] * 0.4, hd = size[2] * 0.4;
      for (const [dx, dz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) g = Math.min(g, this.ground(x + dx, z + dz));
    }
    return this.add({ id: opts.id, kind, position: [x, g + (opts.lift ?? 0), z], size, yawDeg: opts.yaw ?? 0, material, detail: opts.detail ?? 3, ...(opts.repeat ? { repeat: opts.repeat } : {}) });
  }
  track(t: Track) {
    if (this.tracks.length < 24) this.tracks.push(t);
  }
}

const facing = (x: number, z: number, tx: number, tz: number) => (Math.atan2(tx - x, tz - z) * 180) / Math.PI;

/* the place: ground, water, the far horizon and the sky */
function stageGround(S: Stage, p: StoryPlan) {
  const st = p.setting;
  const G = p.ground;
  const terrain = (x: number, z: number, w: number, d: number, relief: number, material: Material, id = "ground") => {
    // the Mirror's own ground, when it designed one: its kind, its relief, its colour
    const variant = G?.variant;
    const mat: Material = G ? ({ dunes: "gold", meadow: "foliage", rocky: "stone", terraces: "stone", crater: "stone", glass: "obsidian", ice: "pearl" } as const)[G.variant] : material;
    const rel = G ? G.relief : relief;
    S.surfaces.push({ kind: "terrain", x, z, w, d, y: 0, relief: rel, material: mat, ...(variant ? { variant } : {}) });
    S.add({ id, kind: "terrain", position: [x, 0, z], size: [w, Math.max(0.05, rel), d], yawDeg: 0, material: mat, detail: 2, ...(variant ? { variant } : {}), ...(G?.color ? { color: G.color } : {}) });
  };
  const floor = (x: number, z: number, w: number, d: number, y: number, material: Material = "stone", id = "floor") => {
    S.add({ id, kind: "floor", position: [x, y - 0.3, z], size: [w, 0.3, d], yawDeg: 0, material, detail: 3 });
    S.surfaces.push({ kind: "floor", x, z, w, d, y, relief: 0, material });
  };
  const mountains = (n: number, far = 80) => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.15 + (i / Math.max(1, n - 1)) * 0.7) + (S.r() - 0.5) * 0.2; // spread behind the scene
      const r = far + S.r() * 20;
      const w = 50 + S.r() * 40;
      S.add({ id: "mountain", kind: "mountain", position: [Math.cos(a) * r, -2, Math.sin(a) * r], size: [Math.min(100, w), 22 + S.r() * 26, Math.min(100, w * 0.8)], yawDeg: 0, material: "stone", detail: 1 });
    }
  };
  // a ground the Mirror designed decides the water too (the setting's own layout otherwise)
  const layout: Setting = G ? (G.water === "river" ? "river" : G.water === "sea" ? "coast" : st === "city" || st === "temple" || st === "cosmic" ? st : "plains") : st;
  switch (layout) {
    case "desert": terrain(0, -10, 100, 100, 5, "gold", "dunes"); if (S.r() < 0.5) mountains(3, 90); break;
    case "coast": {
      terrain(-24, -10, 50, 90, 3, "foliage", "shore");
      floor(4, -8, 10, 56, 0.4, "stone", "quay");
      S.add({ id: "sea", kind: "water", position: [44, 0.05, -10], size: [70, 0.2, 100], yawDeg: 0, material: "water", detail: 2 });
      break;
    }
    case "island":
      S.add({ id: "sea", kind: "water", position: [0, 0.05, -10], size: [100, 0.2, 100], yawDeg: 0, material: "water", detail: 2 });
      terrain(0, -6, 56, 56, 4, "foliage", "island");
      break;
    case "forest": terrain(0, -10, 100, 100, 3, "foliage", "forest-floor"); mountains(2, 95); break;
    case "mountains": terrain(0, -10, 100, 100, 7, "stone", "slopes"); mountains(5, 70); break;
    case "river":
      terrain(0, 18, 100, 30, 2.5, "foliage", "near-bank");
      terrain(0, -46, 100, 50, 3.5, "foliage", "far-bank");
      S.add({ id: "river", kind: "water", position: [0, 0.02, -9], size: [100, 0.2, 24], yawDeg: 0, material: "water", detail: 2 });
      mountains(3, 90);
      break;
    case "plains": {
      terrain(0, -10, 100, 100, 2.2, "foliage", "plain");
      if (!G || G.variant !== "glass") mountains(G ? 3 : 4, 85);
      if (G?.water === "lake") S.add({ id: "lake", kind: "water", position: [16, S.ground(16, -20) + 0.08, -20], size: [18, 0.2, 14], yawDeg: 0, material: "water", detail: 2 });
      break;
    }
    case "village": terrain(0, -10, 90, 90, 2.5, "foliage", "fields"); mountains(2, 85); break;
    case "ruins": terrain(0, -10, 90, 90, 3, "stone", "ruin-ground"); mountains(2, 85); break;
    case "city": floor(0, -12, 56, 64, 0.3, "stone", "plaza"); break;
    case "temple": floor(0, -10, 34, 52, 0.3, "pearl", "sanctuary-floor"); break;
    case "cosmic": {
      floor(0, 6, 10, 18, 0.3, "pearl", "landing");
      floor(0, -14, 26, 22, 1.5, "pearl", "terrace");
      S.add({ id: "rise", kind: "stairs", position: [0, 0.3, -2], size: [4, 1.2, 4], yawDeg: 0, material: "pearl", detail: 3 });
      S.surfaces.push({ kind: "floor", x: 0, z: -2, w: 4, d: 4, y: 0.9, relief: 0, material: "pearl" });
      floor(-22, -30, 12, 12, 4, "silver", "isle-west");
      floor(22, -32, 12, 12, 3, "silver", "isle-east");
      break;
    }
  }
  // the sky body: the moon by night and at dusk, the low sun at dawn (and some dusks), none at midday — unless the Mirror drew its own sky
  if (p.time !== "day" && !p.sky?.bodies.length) {
    const sun = p.time === "dawn" || (p.time === "dusk" && S.r() < 0.4);
    const a = Math.PI * (1.3 + S.r() * 0.4);
    S.add({ id: sun ? "sun" : "moon", kind: "moon", position: [Math.cos(a) * 95, sun ? 6 : 26 + S.r() * 14, Math.sin(a) * 95], size: [sun ? 16 : 10, 1, 1], yawDeg: 0, material: sun ? "gold" : "pearl", detail: 1 });
  }
  if (st === "cosmic") {
    for (let i = 0; i < 2; i++) S.add({ id: "orb", kind: "moon", position: [-60 + i * 110, 30 + i * 12, -90 + i * 20], size: [8 + i * 6, 1, 1], yawDeg: 0, material: i ? "gold" : "pearl", detail: 1 });
  }
}

/* where the landmarks stand: a focal place ahead, the others around the path */
function slotsFor(st: Setting): [number, number][] {
  switch (st) {
    case "coast": return [[-8, -22], [5, -30], [-14, -6], [-16, 8], [-24, -34]];
    case "river": return [[4, -32], [-10, -9], [14, 8], [18, -30], [-16, -32]];
    case "island": return [[0, -16], [-12, -6], [12, -8], [-14, -22], [9, -26]];
    case "city": return [[0, -30], [-14, -14], [14, -14], [-14, 2], [14, 2]];
    case "temple": return [[0, -26], [0, -10], [-10, -2], [10, -2], [0, -34]];
    case "cosmic": return [[0, -16], [-22, -30], [22, -32], [-3, 8], [6, -20]];
    case "village": return [[0, -16], [0, -4], [-14, -10], [14, -10], [-8, -26]];
    default: return [[0, -22], [-12, -8], [13, -10], [-10, 4], [12, -32]];
  }
}

const isFlatEra = (e: Era) => e === "ancient" || e === "eastern" || e === "tribal";

/* a landmark: several shapes composed into one recognizable place. Returns the main object's id (for hotspots and echoes). */
function stageLandmark(S: Stage, lm: StoryPlan["landmarks"][number], x: number, z: number, p: StoryPlan, focal: boolean): string | null {
  const era = p.era;
  if (lm.type === "form" && lm.place) {
    // a structure the Mirror designed: placed, scaled, arranged, set in motion — standing on the land or floating above it
    const pl = lm.place;
    const id = S.add({
      id: pl.form, kind: "form", form: pl.form, position: [x, S.ground(x, z) + pl.lift, z], size: pl.scale, yawDeg: facing(x, z, 0, 14),
      material: pl.material, detail: 3, ...(pl.arrange ? { arrange: pl.arrange } : {}), ...(pl.color ? { color: pl.color } : {}), ...(pl.glow !== undefined ? { glow: pl.glow } : {}),
    });
    if (id && pl.motion) S.track({ objectId: id, effect: pl.motion, start: 0, end: 120, strength: pl.motionK });
    return id;
  }
  const type = lm.type as LandmarkType;
  const glow: Material = era === "future" || p.setting === "cosmic" ? "pearl" : "stone";
  const face = facing(x, z, 0, 14); // toward the visitor's arrival
  const k = focal ? 1.25 : 1;
  const rot = (dx: number, dz: number): [number, number] => {
    const a = (face * Math.PI) / 180;
    return [x + dx * Math.cos(a) + dz * Math.sin(a), z - dx * Math.sin(a) + dz * Math.cos(a)];
  };
  const at = (dx: number, dz: number) => rot(dx, dz);
  switch (type) {
    case "temple": case "library": {
      const W = 10 * k, D = 14 * k, base = S.ground(x, z);
      const main = S.add({ id: type, kind: "floor", position: [x, base, z], size: [W, 1.1, D], yawDeg: face, material: glow, detail: 3 });
      S.surfaces.push({ kind: "floor", x, z, w: W * 0.8, d: D * 0.8, y: base + 1.1, relief: 0, material: glow });
      const colH = 6 * k;
      for (const side of [-1, 1]) {
        const [cx, cz] = at(side * (W / 2 - 0.8), D / 2 - 1);
        const a = (face * Math.PI) / 180;
        S.add({ id: `${type}-columns`, kind: "column", position: [cx, base + 1.1, cz], size: [0.8, colH, 0.8], yawDeg: 0, material: era === "eastern" ? "gold" : "pearl", detail: 4, repeat: { count: Math.round(D / 2.6), step: [-Math.sin(a) * 2.6, 0, -Math.cos(a) * 2.6] } });
      }
      if (era === "eastern" || era === "ancient" && type === "library") {
        const [dx, dz] = at(0, 0);
        S.add({ id: `${type}-dome`, kind: "dome", position: [dx, base + 1.1 + colH, dz], size: [W * 0.8, W * 0.45, W * 0.8], yawDeg: 0, material: "gold", detail: 3 });
      } else if (isFlatEra(era)) {
        S.add({ id: `${type}-lintel`, kind: "floor", position: [x, base + 1.1 + colH, z], size: [W, 0.6, D], yawDeg: face, material: glow, detail: 3 });
      } else {
        S.add({ id: `${type}-roof`, kind: "roof", position: [x, base + 1.1 + colH, z], size: [W + 0.6, 2.6 * k, D + 0.6], yawDeg: face, material: glow, detail: 3 });
      }
      const [sx, sz] = at(0, D / 2 + 1.2);
      S.add({ id: `${type}-steps`, kind: "stairs", position: [sx, base, sz], size: [W * 0.6, 1.1, 2.4], yawDeg: face, material: glow, detail: 3 });
      S.surfaces.push({ kind: "floor", x: sx, z: sz, w: 2, d: 2, y: base + 0.5, relief: 0, material: glow });
      return main;
    }
    case "palace": {
      const main = S.place("wall", ...at(0, -4), [22 * k, 9, 1.2], "stone", { yaw: face, detail: 4, id: "palace" });
      for (const s of [-1, 1]) S.place("tower", ...at(s * 11 * k, -4), [4, 16 * k, 4], "pearl", { detail: 3, id: "palace-tower" });
      const [dx, dz] = at(0, -10);
      S.add({ id: "palace-dome", kind: "dome", position: [dx, S.ground(dx, dz) + 4, dz], size: [12, 8, 12], yawDeg: 0, material: "gold", detail: 3 });
      S.place("archway", ...at(0, -3.2), [4.5, 6.5, 1.6], "gold", { yaw: face, detail: 4, id: "palace-gate" });
      return main;
    }
    case "pyramid": {
      const main = S.place("pyramid", x, z - 12, [30 * k, 20 * k, 30 * k], "gold", { yaw: 0, detail: 3, id: "pyramid" });
      if (focal) S.place("pyramid", x + 34, z - 30, [20, 13, 20], "gold", { detail: 2, id: "pyramid-far" });
      return main;
    }
    case "ziggurat": {
      let y = S.ground(x, z), main: string | null = null;
      for (let i = 0; i < 4; i++) {
        const W = (22 - i * 5) * k;
        const id = S.add({ id: "ziggurat", kind: "floor", position: [x, y, z - 6], size: [W, 3, W], yawDeg: 0, material: "gold", detail: 2 });
        main = main ?? id;
        y += 3;
      }
      S.add({ id: "ziggurat-shrine", kind: "house", position: [x, y, z - 6], size: [4, 3, 4], yawDeg: face, material: "pearl", detail: 3 });
      return main;
    }
    case "obelisk": {
      const main = S.place("obelisk", ...at(-3, 0), [1.4, 13 * k, 1.4], "stone", { detail: 4, id: "obelisk" });
      S.place("obelisk", ...at(3, 0), [1.4, 13 * k, 1.4], "stone", { detail: 4, id: "obelisk" });
      return main;
    }
    case "tower": return S.place("tower", x, z, [5, (era === "future" ? 34 : 20) * k, 5], era === "future" ? "glass" : "pearl", { detail: 4, id: "tower" });
    case "lighthouse": {
      const id = S.place("tower", x, z, [4.5, 18, 4.5], "pearl", { detail: 4, id: "lighthouse" });
      S.add({ id: "lighthouse-flame", kind: "fire", position: [x, S.ground(x, z) + 18, z], size: [1.2, 1, 1.2], yawDeg: 0, material: "gold", detail: 3 });
      return id;
    }
    case "dome": {
      const g = S.ground(x, z);
      return S.add({ id: "dome", kind: "dome", position: [x, g + 4, z], size: [14 * k, 9 * k, 14 * k], yawDeg: 0, material: "gold", detail: 3 });
    }
    case "gate": {
      const main = S.place("archway", x, z, [6 * k, 9 * k, 2], "gold", { yaw: face + 90, detail: 4, id: "gate" });
      for (const s of [-1, 1]) S.place("wall", ...at(s * (6 * k), 0), [7, 6, 1.2], "stone", { yaw: face, detail: 3, id: "gate-wall" });
      return main;
    }
    case "bridge": {
      const g = Math.max(S.ground(x, z + 14), S.ground(x, z - 14));
      return S.add({ id: "bridge", kind: "bridge", position: [x, g - 0.2, z], size: [30, 2.4, 4.5], yawDeg: 90, material: "stone", detail: 3 });
    }
    case "ship": {
      const sea = p.setting === "coast" ? [18, -12] : p.setting === "island" ? [36, -10] : p.setting === "river" ? [x + 10, -9] : null;
      if (!sea) {
        S.add({ id: "pool", kind: "water", position: [x, S.ground(x, z) + 0.05, z], size: [20, 0.2, 14], yawDeg: 0, material: "water", detail: 2 });
        return S.add({ id: "ship", kind: "vessel", position: [x, S.ground(x, z) + 0.2, z], size: [4, 9, 13], yawDeg: face + 90, material: "wood", detail: 3 });
      }
      const id = S.add({ id: "ship", kind: "vessel", position: [sea[0], 0.2, sea[1]], size: [4.5, 11, 15], yawDeg: 10, material: "wood", detail: 3 });
      if (p.setting === "coast") S.add({ id: "ship", kind: "vessel", position: [sea[0] + 9, 0.2, sea[1] - 18], size: [3.5, 8, 11], yawDeg: -20, material: "wood", detail: 2 });
      return id;
    }
    case "camp": {
      let main: string | null = null;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.4;
        const tx = x + Math.cos(a) * 7, tz = z + Math.sin(a) * 7;
        const id = S.place("tent", tx, tz, [3.6, 3, 3.6], "fabric", { yaw: facing(tx, tz, x, z), detail: 3, id: "camp" });
        main = main ?? id;
      }
      const fid = S.place("fire", x, z, [1.4, 1, 1.4], "gold", { id: "camp-fire" });
      if (fid) S.track({ objectId: fid, effect: "sway", start: 0, end: 120, strength: 0.6 });
      return main;
    }
    case "houses": {
      const kind: Material = era === "future" || era === "modern" ? "glass" : era === "tribal" || p.setting === "forest" ? "wood" : isFlatEra(era) || p.setting === "desert" ? "pearl" : "stone";
      let main: string | null = null;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + S.r() * 0.4;
        const hx = x + Math.cos(a) * (8 + S.r() * 3), hz = z + Math.sin(a) * (6 + S.r() * 3);
        const id = S.place("house", hx, hz, [4 + S.r() * 2, kind === "glass" ? 8 + S.r() * 10 : 4.5 + S.r() * 1.5, 4 + S.r() * 2], kind, { yaw: facing(hx, hz, x, z), detail: 3, id: "house" });
        main = main ?? id;
      }
      return main;
    }
    case "market": {
      const id = S.place("canopy", ...at(-4, 0), [4, 0.4, 3], "fabric", { yaw: face, lift: 2.6, detail: 3, id: "market" });
      S.place("canopy", ...at(1, -1), [4, 0.4, 3], "fabric", { yaw: face, lift: 2.6, detail: 3, id: "market" });
      S.place("canopy", ...at(6, 0), [4, 0.4, 3], "fabric", { yaw: face, lift: 2.6, detail: 3, id: "market" });
      return id;
    }
    case "statue": return S.place("statue", x, z, [2.4, 8 * k, 3], era === "classical" ? "pearl" : "gold", { yaw: face, detail: 4, id: "statue" });
    case "altar": {
      const id = S.place("floor", x, z, [3, 1, 2], "stone", { yaw: face, detail: 4, id: "altar" });
      const fid = S.place("fire", x, z, [0.9, 1, 0.9], "gold", { lift: 1, id: "altar-flame" });
      if (fid) S.track({ objectId: fid, effect: "sway", start: 0, end: 120, strength: 0.5 });
      return id;
    }
    case "stone-circle": {
      let main: string | null = null;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const id = S.place("rock", x + Math.cos(a) * 8, z + Math.sin(a) * 8, [1.4, 3.6 + S.r() * 1.4, 0.9], "stone", { yaw: facing(x + Math.cos(a) * 8, z + Math.sin(a) * 8, x, z), detail: 3, id: "stone-circle" });
        main = main ?? id;
      }
      return main;
    }
    case "fire": {
      const id = S.place("fire", x, z, [1.6, 1, 1.6], "gold", { id: "fire" });
      if (id) S.track({ objectId: id, effect: "sway", start: 0, end: 120, strength: 0.7 });
      return id;
    }
    case "great-tree": {
      const id = S.place("tree", x, z, [13 * k, 15 * k, 1], "foliage", { detail: 3, id: "great-tree" });
      if (id) S.track({ objectId: id, effect: "sway", start: 0, end: 120, strength: 0.25 });
      return id;
    }
    case "grove": {
      let main: string | null = null;
      const form = p.setting === "desert" || p.setting === "island" ? 3 : p.setting === "mountains" ? 2 : 1;
      for (let i = 0; i < 7; i++) {
        const tx = x + (S.r() - 0.5) * 16, tz = z + (S.r() - 0.5) * 12;
        const id = S.place("tree", tx, tz, [4 + S.r() * 2, 6 + S.r() * 3, form], "foliage", { detail: 3, id: "grove" });
        main = main ?? id;
      }
      return main;
    }
    case "well": {
      const id = S.place("tower", x, z, [2, 1, 2], "stone", { detail: 3, id: "well" });
      S.place("canopy", x, z, [2.6, 0.3, 2.6], "wood", { lift: 2.4, detail: 3, id: "well-roof" });
      return id;
    }
    case "wall": return S.place("wall", x, z, [26, 7, 1.4], "stone", { yaw: face, detail: 4, id: "wall" });
    case "stairs": {
      const g = S.ground(x, z);
      const id = S.add({ id: "stairs", kind: "stairs", position: [x, g, z + 4], size: [6, 3, 7], yawDeg: face, material: glow, detail: 3 });
      S.add({ id: "stairs-terrace", kind: "floor", position: [x, g, z - 3], size: [12, 3, 8], yawDeg: face, material: glow, detail: 3 });
      S.surfaces.push({ kind: "floor", x, z: z - 3, w: 11, d: 7, y: g + 3, relief: 0, material: glow });
      return id;
    }
    case "garden": return S.place("garden", x, z, [8, 3, 6], "foliage", { yaw: face, detail: 3, id: "garden" });
    case "colonnade": {
      const a = (face * Math.PI) / 180;
      const [lx, lz] = at(-4, 10);
      const id = S.place("column", lx, lz, [0.9, 7, 0.9], "pearl", { detail: 4, id: "colonnade", repeat: { count: 8, step: [-Math.sin(a) * 3, 0, -Math.cos(a) * 3] } });
      const [rx, rz] = at(4, 10);
      S.place("column", rx, rz, [0.9, 7, 0.9], "pearl", { detail: 4, id: "colonnade", repeat: { count: 8, step: [-Math.sin(a) * 3, 0, -Math.cos(a) * 3] } });
      return id;
    }
  }
}

/* how far in front of a landmark (toward the visitor) its people gather; 0 = around it */
const FRONT: Record<LandmarkType, number> = {
  temple: 14, library: 14, palace: 6, pyramid: 12, ziggurat: 12, obelisk: 0, tower: 6, lighthouse: 6, dome: 12, gate: 6, bridge: 18, ship: 0, camp: 0, houses: 0,
  market: 3, statue: 0, altar: 3, "stone-circle": 0, fire: 0, "great-tree": 0, grove: 0, well: 0, wall: 5, stairs: 10, garden: 5, colonnade: 4,
};

/* the people: where they stand and what they do (gathered at (cx, cz), honouring the landmark at (lx, lz)) */
function stagePeople(S: Stage, group: StoryPlan["people"][number], cx: number, cz: number, lx: number, lz: number, gi: number): string | null {
  const room = Math.max(0, 26 - S.figures);
  const n = Math.min(group.count, room);
  if (!n) return null;
  let first: string | null = null;
  const body = group.body && group.body !== "humanoid" ? group.body : null;
  const fig = (x: number, z: number, pose: number, yaw: number, hh = 1.72) => {
    const h = group.height ? group.height * (hh / 1.72) : hh;
    // beings of any body the Mirror imagined; people otherwise
    const id = body
      ? S.add({
          id: `beings-${gi}`, kind: "being", variant: body, position: [x, S.ground(x, z) + (body === "orb" ? 0.6 : 0), z],
          size: [body === "orb" ? Math.max(0.4, h * 0.3) : h * 0.32, h, body === "quadruped" ? h * 1.3 : body === "serpent" ? h * 1.5 : h * 0.25],
          yawDeg: yaw, material: gi % 2 ? "pearl" : "silver", detail: 4, pose: Math.round(pose), ...(group.color ? { color: group.color } : {}), ...(group.glow !== undefined ? { glow: group.glow } : {}),
        })
      : S.place("figure", x, z, [0.55, h, pose || 0.4], gi % 2 ? "pearl" : "silver", { yaw, detail: 4, id: `people-${gi}` });
    if (id && body === "orb") S.track({ objectId: id, effect: "float", start: 0, end: 120, strength: 0.7 });
    if (id) S.figures++;
    first = first ?? id;
    return id;
  };
  const height = () => (S.r() < 0.15 ? 1.25 : 1.62 + S.r() * 0.18);
  switch (group.activity) {
    case "gathered": case "celebrating": case "seated": {
      const pose = group.activity === "seated" ? 1 : group.activity === "celebrating" ? 3 : 0;
      const R = Math.max(3, 2.2 + n * 0.28);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + gi;
        const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
        fig(x, z, group.activity === "celebrating" && i % 3 === 2 ? 0 : pose, facing(x, z, cx, cz), height());
      }
      break;
    }
    case "kneeling": case "praying": {
      // rows facing the place they honour
      const perRow = Math.min(5, n);
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / perRow), col = i % perRow;
        const x = cx + (col - (perRow - 1) / 2) * 1.6, z = cz + row * 1.8;
        fig(x, z, group.activity === "praying" && i % 2 ? 3 : 2, facing(x, z, lx, lz));
      }
      break;
    }
    case "walking": case "procession": case "journeying": {
      // they move along a road toward the place, one after another; their echoes follow
      const path: Vec[] = [];
      const sx = cx + (gi % 2 ? -10 : 10), sz = 12;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const x = sx + (cx - sx) * t + Math.sin(t * Math.PI) * 3, z = sz + (cz - sz) * t;
        path.push([Math.round(x * 100) / 100, Math.round(S.ground(x, z) * 100) / 100, Math.round(z * 100) / 100]);
      }
      const gap = group.activity === "procession" ? 2.2 : 4;
      for (let i = 0; i < Math.min(n, 8); i++) {
        const id = fig(path[0][0], path[0][2], group.activity === "journeying" && i === 0 ? 4 : 0, facing(path[0][0], path[0][2], lx, lz), height());
        if (id) S.track({ objectId: id, effect: "walk", start: 2 + i * gap, end: 36 + i * gap, strength: 1, path });
      }
      break;
    }
    default: {
      // standing, watching, working: a loose group turned toward the place
      for (let i = 0; i < n; i++) {
        const x = cx + (S.r() - 0.5) * 8, z = cz + S.r() * 5;
        fig(x, z, group.activity === "working" && i % 2 ? 4 : 0, facing(x, z, lx, lz), height());
      }
    }
  }
  return first;
}

/** stage the plan as a manifest (and its narration) */
export function directScene(input: StoryPlan, seed: number): { manifest: Manifest; narration: Narration[] } {
  let plan = input;
  const S = new Stage(seed >>> 0);
  const pal = PALETTES[plan.time];
  const deep = plan.setting === "desert" ? "#6B5A40" : plan.setting === "cosmic" ? "#4A4268" : plan.setting === "mountains" || plan.setting === "ruins" ? "#5A584E" : pal.deep;
  stageGround(S, plan);

  // a few trees and rocks so the land is never bare (kind and form by setting)
  const scatter = (kind: "tree" | "rock", count: number, form: number, near = 18, far = 44) => {
    for (let i = 0; i < count; i++) {
      const a = S.r() * Math.PI * 2, r = near + S.r() * (far - near);
      const x = Math.cos(a) * r, z = -10 + Math.sin(a) * r;
      if ((Math.abs(x) < 7 && z > -6) || Math.hypot(x, z - 14) < 10) continue; // keep the arrival and its view clear
      if (kind === "tree") S.place("tree", x, z, [3.5 + S.r() * 3, 6 + S.r() * 5, form], "foliage", { detail: 2, id: "tree" });
      else S.place("rock", x, z, [1 + S.r() * 2.4, 0.8 + S.r() * 1.6, 1 + S.r() * 2], "stone", { yaw: S.r() * 360, detail: 2, id: "rock" });
    }
  };
  switch (plan.ground ? "designed" : plan.setting) {
    case "forest": scatter("tree", 16, S.r() < 0.4 ? 2 : 1, 14, 40); break;
    case "island": scatter("tree", 8, 3, 9, 22); break;
    case "desert": scatter("tree", 3, 3, 12, 30); scatter("rock", 4, 1); break;
    case "mountains": scatter("tree", 8, 2); scatter("rock", 8, 1, 10, 36); break;
    case "river": case "village": case "plains": scatter("tree", 8, plan.era === "eastern" || plan.era === "classical" ? 5 : 1); scatter("rock", 3, 1); break;
    case "ruins": scatter("rock", 10, 1, 8, 34); scatter("tree", 4, 4); break;
    case "coast": scatter("tree", 5, 5, 14, 30); break;
    default: break;
  }
  if (plan.setting === "ruins") {
    // broken columns and fallen walls are the place itself
    for (let i = 0; i < 6; i++) S.place("column", -9 + i * 3.6, -14 + (S.r() - 0.5) * 2, [0.9, 1.5 + S.r() * 5, 0.9], "pearl", { detail: 3, id: "broken-column" });
  }

  // a river is always crossable: a bridge where the plan names none
  if (plan.setting === "river" && !plan.landmarks.some((l) => l.type === "bridge")) {
    if (plan.landmarks.length >= 5) plan = { ...plan, landmarks: plan.landmarks.slice(0, 4) };
    plan = { ...plan, landmarks: [plan.landmarks[0], { type: "bridge", label: "The crossing", question: "" }, ...plan.landmarks.slice(1)] };
    plan.people = plan.people.map((g) => ({ ...g, near: g.near >= 1 ? g.near + 1 : g.near }));
  }
  // the landmarks: the first is the heart of the scene
  const slots = slotsFor(plan.setting);
  const lmIds: (string | null)[] = [];
  plan.landmarks.forEach((lm, i) => {
    const [x, z] = slots[i] ?? [(S.r() - 0.5) * 30, -10 - S.r() * 20];
    lmIds.push(stageLandmark(S, lm, x, z, plan, i === 0));
  });

  // the people, each group near its landmark
  plan.people.forEach((g, gi) => {
    const [lx, lz] = slots[g.near] ?? slots[0];
    const type = plan.landmarks[g.near]?.type ?? plan.landmarks[0].type;
    // the gathering point: in front of the landmark, toward the visitor's arrival (on the quay for a ship)
    const f = type === "form" ? 9 : FRONT[type], L = Math.hypot(0 - lx, 14 - lz) || 1;
    const [cx, cz] = type === "ship" && (plan.setting === "coast" || plan.setting === "island") ? (plan.setting === "coast" ? [3, -14] : [12, -8]) : [lx + ((0 - lx) / L) * f, lz + ((14 - lz) / L) * f];
    const id = stagePeople(S, g, cx, cz, lx, lz, gi);
    if (id && g.question && S.hotspots.length < 10) S.hotspots.push({ objectId: id, label: g.role.slice(0, 72), question: g.question });
  });
  if (!plan.people.length) stagePeople(S, { role: "a figure", count: 2, activity: "walking", near: 0, question: "" }, slots[0][0], slots[0][1] + FRONT[plan.landmarks[0].type], slots[0][0], slots[0][1], 0);

  // time: the heart echoes, the other landmarks gather out of the light one after another
  lmIds.forEach((id, i) => {
    if (!id) return;
    if (i === 0) S.track({ objectId: id, effect: "echo", start: 0, end: 60, strength: 0.7 });
    else S.track({ objectId: id, effect: "materialize", start: 1 + i * 2.5, end: 5 + i * 2.5, strength: 1 });
    const lm = plan.landmarks[i];
    if (S.hotspots.length < 12) S.hotspots.push({ objectId: id, label: lm.label.slice(0, 72), question: lm.question || `What happened at ${lm.label}?`.slice(0, 220) });
  });
  for (const o of S.objects) if (o.kind === "water" && S.tracks.length < 24) S.track({ objectId: o.id, effect: "ripple", start: 0, end: 120, strength: 0.5 });

  // the visitor arrives facing the heart, on a road that leads there
  const sy = S.ground(0, 14);
  const [fx, fz] = slots[0];
  // the road: from the arrival to the heart, crossing the river at its bridge
  const bi = plan.landmarks.findIndex((l) => l.type === "bridge");
  const via: [number, number][] = bi >= 0 ? [[slots[bi][0], 7], [slots[bi][0], -25]] : [];
  const knots: [number, number][] = [[0, 14], ...via, [fx, fz + 8]];
  const road: Vec[] = [];
  for (let k = 0; k < knots.length - 1; k++) {
    const [ax, az] = knots[k], [bx, bz] = knots[k + 1];
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 6));
    for (let i = k === 0 ? 0 : 1; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps, z = az + ((bz - az) * i) / steps;
      road.push([Math.round(x * 100) / 100, Math.round((S.ground(x, z) + 1.65) * 100) / 100, Math.round(z * 100) / 100]);
    }
  }
  S.walkPaths.push(road.slice(0, 16));

  const manifest: Manifest = {
    version: "0.2",
    seed: S.seed,
    title: plan.title,
    userIntent: plan.userIntent,
    classification: plan.classification,
    context: plan.context,
    sceneDuration: 60,
    style: {
      background: plan.palette?.background ?? pal.bg,
      palette: plan.palette?.colors.length ? plan.palette.colors : [pal.pearl, pal.gold, plan.setting === "cosmic" ? "#B7A9E0" : pal.cool, deep, "#B4C3D0"],
      translucency: plan.setting === "cosmic" ? 0.45 : 0.25,
      echoIntensity: plan.mood === "mysterious" || plan.mood === "sacred" ? 0.5 : 0.32,
      ambient: pal.ambient,
    },
    spawn: [0, Math.round((sy + 1.65) * 100) / 100, 14],
    objects: S.objects,
    walkPaths: S.walkPaths,
    tracks: S.tracks,
    hotspots: S.hotspots.slice(0, 12),
    ...(plan.forms?.length ? { forms: plan.forms.filter((f) => S.objects.some((o) => o.form === f.id)) } : {}),
    ...(plan.sky ? { sky: plan.sky } : {}),
  };
  const narration = plan.narration.length
    ? plan.narration.map((n) => ({ at: Math.min(n.at, 58), text: n.text }))
    : [{ at: 1, text: `${plan.title}. ${plan.context}` }];
  return { manifest, narration };
}

/** a stable seed for a text (the same conversation raises the same world) */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 2147483647;
}

/**
 * stage a plan so that something always stands: the whole design if the gate accepts it; else without the sky,
 * then without the Mirror's own forms (its preset places, ground and people kept); returns what had to be left out
 */
export function stageSafely(plan: StoryPlan, seed: number): { manifest: Manifest; narration: Narration[]; dropped: string[]; errors: string[] } | null {
  const tries: [string[], StoryPlan][] = [
    [[], plan],
    [["sky"], { ...plan, sky: undefined }],
    [["sky", "forms"], { ...plan, sky: undefined, forms: undefined, landmarks: plan.landmarks.filter((l) => l.type !== "form").length ? plan.landmarks.filter((l) => l.type !== "form") : [{ type: "temple", label: plan.landmarks[0].label, question: plan.landmarks[0].question }] }],
  ];
  let errors: string[] = [];
  for (const [dropped, p] of tries) {
    const { manifest, narration } = directScene(p, seed);
    const v = validateManifest(manifest);
    if (v.ok) return { manifest: v.manifest, narration, dropped, errors };
    errors = v.errors.slice(0, 6);
  }
  return null;
}
