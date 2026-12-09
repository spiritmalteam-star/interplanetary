/* THE ARCHIVE'S OWN LENS — pure helpers for the Interplanetary observatory.

   Everything here reads the Codex Exobiologica archive exactly as it is
   (public/chronoscope: index.json, assets.json, details/chunk-NNN.json) and
   derives only what its own fields support. Nothing is invented: a relation
   is computed from fields the record carries, a "region" is a distance band,
   and artwork that does not exist stays "pending" — never a neighbour's
   picture. Pure data and small functions (unit-tested); fetching is at the
   bottom and is the only I/O. */

export type Dimension = "being" | "world" | "technology" | "life";
export const DIMENSIONS: readonly Dimension[] = ["being", "world", "technology", "life"] as const;

/** a row of the lightweight index (all 3,212 civilizations) */
export interface ArchiveRow {
  i: string;
  n: string;
  e?: string;
  s?: string;
  h?: string;
  d?: number | null;
  k?: string | null;
  kn?: number | null;
  b?: string | null;
  hue?: number | null;
  c: number;
  x: number;
}

export interface ReadyAsset { entityId: string; role: string; version: string; file: string }

/* ----------------------- how well each thing is known ----------------------- */

/** the three kinds of statement the observatory keeps apart, always visibly */
export type Epistemic = "established" | "theoretical" | "imagined";

export const EPISTEMIC: Record<Epistemic, { label: string; gist: string }> = {
  established: {
    label: "Established",
    gist: "Measured or observed by science. The ground we actually stand on.",
  },
  theoretical: {
    label: "Theoretical",
    gist: "Reasoned from known physics or biology, but not observed. A possibility, not a finding.",
  },
  imagined: {
    label: "Imagined",
    gist: "A civilization profile of this archive: invention kept coherent, never claimed as fact.",
  },
};

export type ObservatoryView = "civilizations" | "worlds" | "technology" | "life" | "systems" | "discovery";
export const VIEWS: readonly ObservatoryView[] = ["civilizations", "worlds", "technology", "life", "systems", "discovery"] as const;

/** The reference frame stands beside each view: only statements that are true of the real universe,
    each marked as established or theoretical — so the imagined profiles are never mistaken for either. */
export const REFERENCE_FRAME: Record<ObservatoryView, { kind: Exclude<Epistemic, "imagined">; text: string }[]> = {
  civilizations: [
    { kind: "established", text: "No extraterrestrial life or technology has been detected to date." },
    { kind: "theoretical", text: "The Drake equation (1961) is a way of organising what we do not know about how many civilizations might exist; it is not a count." },
  ],
  worlds: [
    { kind: "established", text: "Thousands of exoplanets have been confirmed by telescopes; their surfaces and atmospheres are still largely unknown." },
    { kind: "theoretical", text: "The habitable zone — the orbit where liquid water could persist — is a model, not a promise of life." },
  ],
  technology: [
    { kind: "established", text: "Humanity has not observed any technology beyond Earth." },
    { kind: "theoretical", text: "The Kardashev scale (1964) ranks civilizations by the energy they command. It is a thought framework, not a measurement." },
  ],
  life: [
    { kind: "established", text: "Life is known on one planet only: Earth. Its chemistry is carbon and water." },
    { kind: "theoretical", text: "Astrobiology asks which other chemistries could carry life; none has been observed." },
  ],
  systems: [
    { kind: "established", text: "The nearest known star beyond the Sun is Proxima Centauri, about 4.2 light-years away." },
    { kind: "theoretical", text: "A star's name in a profile may be real, but the civilization placed around it is imagined." },
  ],
  discovery: [
    { kind: "theoretical", text: "Links here are computed from fields the records themselves carry — a shared star, a shared biochemistry, a neighbouring distance. They show how the imagined records relate, not astronomy." },
  ],
};

/* ------------------------------- regions ------------------------------- */

/** distance bands of the archive: a region is a range of distance in light-years, named by what that range is */
export interface Region { id: string; label: string; min: number; max: number }
export const REGIONS: readonly Region[] = [
  { id: "sol", label: "Sol's doorstep", min: 0, max: 20 },
  { id: "near", label: "The near stars", min: 20, max: 100 },
  { id: "arm", label: "The local arm", min: 100, max: 1000 },
  { id: "disc", label: "The galactic disc", min: 1000, max: 10000 },
  { id: "far", label: "The far reaches", min: 10000, max: Infinity },
];

export function regionOf(d: number | null | undefined): Region | null {
  if (typeof d !== "number" || !Number.isFinite(d) || d < 0) return null;
  return REGIONS.find((r) => d >= r.min && d < r.max) ?? null;
}

export function countByRegion(rows: readonly ArchiveRow[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(REGIONS.map((r) => [r.id, 0]));
  for (const row of rows) {
    const r = regionOf(row.d);
    if (r) out[r.id]++;
  }
  return out;
}

/** the star systems of a region: one entry per star name, with the civilizations that name it */
export interface StarSystem { star: string; d: number; civs: ArchiveRow[] }
export function systemsIn(rows: readonly ArchiveRow[], regionId: string): StarSystem[] {
  const region = REGIONS.find((r) => r.id === regionId);
  if (!region) return [];
  const by = new Map<string, StarSystem>();
  for (const row of rows) {
    if (typeof row.d !== "number" || row.d < region.min || row.d >= region.max) continue;
    const star = (row.s ?? "").trim();
    if (!star) continue;
    const sys = by.get(star);
    if (sys) sys.civs.push(row);
    else by.set(star, { star, d: row.d, civs: [row] });
  }
  return [...by.values()].sort((a, b) => a.d - b.d || a.star.localeCompare(b.star));
}

/* ------------------------------- discovery ------------------------------- */

export type RelationKind = "star" | "biochemistry" | "distance" | "tier";
export interface Relation { kind: RelationKind; row: ArchiveRow }

export const RELATION_LABEL: Record<RelationKind, string> = {
  star: "Shares its star",
  biochemistry: "Shares its biochemistry",
  distance: "A near neighbour in distance",
  tier: "Stands at the same Kardashev reach",
};

/** relations computed from the index's own fields; at most `limit` per kind, nearest first, never the record itself */
export function relationsOf(rows: readonly ArchiveRow[], id: string, limit = 4): Relation[] {
  const me = rows.find((r) => r.i === id);
  if (!me) return [];
  const out: Relation[] = [];
  const used = new Set<string>([id]);
  const take = (kind: RelationKind, pool: ArchiveRow[]) => {
    let n = 0;
    for (const row of pool) {
      if (n >= limit) break;
      if (used.has(row.i)) continue;
      used.add(row.i);
      out.push({ kind, row });
      n++;
    }
  };
  const dist = (r: ArchiveRow) => Math.abs((r.d ?? Infinity) - (me.d ?? Infinity));
  const sameStar = me.s ? rows.filter((r) => r.s && r.s === me.s) : [];
  take("star", sameStar.sort(dist2(me)));
  const sameBio = me.b ? rows.filter((r) => r.b && r.b === me.b) : [];
  take("biochemistry", [...sameBio].sort((a, b) => dist(a) - dist(b)));
  const near = typeof me.d === "number" ? rows.filter((r) => typeof r.d === "number") : [];
  take("distance", [...near].sort((a, b) => dist(a) - dist(b)));
  const sameTier = typeof me.kn === "number" ? rows.filter((r) => typeof r.kn === "number" && Math.abs((r.kn as number) - (me.kn as number)) <= 0.05) : [];
  take("tier", [...sameTier].sort((a, b) => dist(a) - dist(b)));
  return out;
}
function dist2(me: ArchiveRow) {
  return (a: ArchiveRow, b: ArchiveRow) => Math.abs((a.d ?? 0) - (me.d ?? 0)) - Math.abs((b.d ?? 0) - (me.d ?? 0));
}

/* ------------------------------- searching ------------------------------- */

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** a gentle, whole-archive search over the index fields (name, epithet, star, homeworld, biochemistry, id) */
export function searchRows(rows: readonly ArchiveRow[], q: string, limit = 60): ArchiveRow[] {
  const needle = fold(q.trim());
  if (!needle) return [];
  const words = needle.split(/\s+/).filter(Boolean);
  const out: ArchiveRow[] = [];
  for (const r of rows) {
    const hay = fold([r.i, r.n, r.e, r.s, r.h, r.b].filter(Boolean).join(" | "));
    if (words.every((w) => hay.includes(w))) {
      out.push(r);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/* ------------------------------- artwork ------------------------------- */

/** the newest finished artwork of each (record, dimension); a dimension without one is PENDING and says so */
export function readyMap(ready: readonly ReadyAsset[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const a of [...ready].sort((x, y) => (x.version > y.version ? 1 : -1))) m.set(`${a.entityId}/${a.role}`, a.file);
  return m;
}
export const artUrl = (file: string) => `/chronoscope/art/${file}`;
export function dimensionArt(map: Map<string, string>, id: string, dim: Dimension): string | null {
  const f = map.get(`${id}/${dim}`);
  return f ? artUrl(f) : null;
}

/* --------------------------------- I/O --------------------------------- */

export interface ArchiveIndex { total: number; civilian: number; rows: ArchiveRow[]; ready: ReadyAsset[] }

let indexPromise: Promise<ArchiveIndex> | null = null;
export function loadArchiveIndex(): Promise<ArchiveIndex> {
  if (!indexPromise) {
    indexPromise = Promise.all([fetch("/chronoscope/index.json").then((r) => r.json()), fetch("/chronoscope/assets.json").then((r) => r.json())])
      .then(([ix, assets]) => ({
        total: ix.manifest?.total ?? ix.rows.length,
        civilian: ix.manifest?.civilian ?? ix.rows.length,
        rows: ix.rows as ArchiveRow[],
        ready: (assets.ready ?? []) as ReadyAsset[],
      }))
      .catch((e) => {
        indexPromise = null;
        throw e;
      });
  }
  return indexPromise;
}

const chunkCache = new Map<string, Promise<unknown[]>>();
/** one full civilization record (the chunk is fetched once and kept) */
export async function loadRecord<T>(row: ArchiveRow): Promise<T | null> {
  const key = `chunk-${String(row.c).padStart(3, "0")}.json`;
  let p = chunkCache.get(key);
  if (!p) {
    p = fetch(`/chronoscope/details/${key}`).then((r) => r.json() as Promise<unknown[]>);
    p.catch(() => chunkCache.delete(key));
    chunkCache.set(key, p);
  }
  const list = await p;
  return (list[row.x] as T) ?? null;
}
