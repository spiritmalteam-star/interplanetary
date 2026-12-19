/* ------------------------------------------------------------------ */
/*  THE CODEX'S RECORDS (founder, 2026-12-17) — the 250 civilisations  */
/*  of the Exopedia (each with four artworks: being, world, life,      */
/*  technology) and the 80 interdimensional records of the archive,   */
/*  each with its own subject, locus, geometry and encounter art.     */
/*  The index is small and read once; a civilisation's full record is */
/*  read from its own chunk only when it is looked at.                 */
/* ------------------------------------------------------------------ */

export type CodexKind = "civ" | "entity";
export const ART_VIEWS = ["being", "world", "life", "technology"] as const;
export type ArtView = (typeof ART_VIEWS)[number];
export const ENTITY_ART_VIEWS = ["subject", "locus", "geometry", "encounter"] as const;
export type EntityArtView = (typeof ENTITY_ART_VIEWS)[number];
export type CodexArtView = ArtView | EntityArtView;

/** Use existing translated labels, with distinct meanings for the entity archive. */
export const ART_VIEW_LABELS: Record<CodexArtView, string> = {
  being: "Being", world: "World", life: "Life", technology: "Technology",
  subject: "Appearance", locus: "Locus", geometry: "Geometry", encounter: "Encounters",
};

export function artViews(kind: CodexKind): readonly CodexArtView[] {
  return kind === "entity" ? ENTITY_ART_VIEWS : ART_VIEWS;
}

export function activeArtView(kind: CodexKind, view: CodexArtView): CodexArtView {
  const views = artViews(kind);
  return views.includes(view) ? view : views[0];
}

export interface CodexCard {
  kind: CodexKind;
  id: string;
  name: string;
  epithet: string;
  hue: number;
  accent?: string;
  /** civilisations: their four artworks (file names under /chronoscope/art) */
  art?: Partial<Record<ArtView, string>>;
  /** civilisations: the record's position (for its detail chunk) */
  idx?: number;
  star?: string;
  distance?: number;
  kardashev?: string;
  category?: string;
}

export interface CodexDetail {
  facts: { label: string; value: string }[];
  thesis: string;
  society: string;
  chronicle: string;
  quote: { text: string; source: string } | null;
  technology: { name: string; domain: string; summary: string } | null;
  /** the fields the bridge speaks from (codex-chat-core's record) */
  voice: Record<string, string>;
}

interface IndexProfile {
  i: string;
  n: string;
  e: string;
  s: string;
  h: string;
  d: number;
  k: string;
  b: string;
  hue: number;
  art: Partial<Record<ArtView, string>>;
}

let civs: Promise<CodexCard[]> | null = null;
export function loadCivilisations(): Promise<CodexCard[]> {
  civs ??= fetch("/chronoscope/exopedia.json")
    .then((r) => (r.ok ? r.json() : { profiles: [] }))
    .then((d: { profiles?: IndexProfile[] }) =>
      (d.profiles ?? []).map((p) => ({
        kind: "civ" as const,
        id: p.i,
        name: p.n,
        epithet: p.e,
        hue: p.hue,
        art: p.art,
        idx: Number.parseInt(p.i.replace(/\D/g, ""), 10),
        star: p.s,
        distance: p.d,
        kardashev: p.k,
      }))
    )
    .catch(() => {
      civs = null;
      return [];
    });
  return civs;
}

interface EntityRecord {
  id: string;
  name: string;
  categoryLabel: string;
  classification: string;
  dimensionality: string;
  resonanceSubstrate: string;
  phenomenologicalLocus: string;
  communicationMode: string;
  ontologicalStability: string;
  summary: string;
  phenomenologyAndEncounters: string;
  hyperGeometricAnatomy: string;
  cognitiveImpactAndMessages: string;
  pullQuote: string;
  quoteSource: string;
  accentColor: string;
}

let entities: Promise<EntityRecord[]> | null = null;
function entityRecords(): Promise<EntityRecord[]> {
  entities ??= import("@/lib/data/idm-archive.json").then((m) => (m.default as unknown as EntityRecord[]) ?? []);
  return entities;
}

const hueOf = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 270;
  const n = Number.parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
};

export async function loadEntities(): Promise<CodexCard[]> {
  const list = await entityRecords();
  return list.map((e) => ({ kind: "entity" as const, id: e.id, name: e.name, epithet: e.classification, hue: hueOf(e.accentColor), accent: e.accentColor, category: e.categoryLabel }));
}

const chunks = new Map<number, Promise<Record<string, unknown>[]>>();
function chunk(n: number) {
  if (!chunks.has(n)) {
    chunks.set(
      n,
      fetch(`/chronoscope/details/chunk-${String(n).padStart(3, "0")}.json`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => {
          chunks.delete(n);
          return [];
        })
    );
  }
  return chunks.get(n)!;
}

const s = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

export async function loadDetail(card: CodexCard): Promise<CodexDetail | null> {
  if (card.kind === "entity") {
    const e = (await entityRecords()).find((x) => x.id === card.id);
    if (!e) return null;
    return {
      facts: [
        { label: "Kind", value: e.categoryLabel },
        { label: "Classification", value: e.classification },
        { label: "Dimensionality", value: e.dimensionality },
        { label: "Where it is met", value: e.phenomenologicalLocus },
        { label: "Resonance", value: e.resonanceSubstrate },
        { label: "Communication", value: e.communicationMode },
        { label: "Stability", value: e.ontologicalStability },
      ].filter((f) => f.value),
      thesis: e.summary,
      society: e.phenomenologyAndEncounters,
      chronicle: e.cognitiveImpactAndMessages,
      quote: e.pullQuote ? { text: e.pullQuote, source: e.quoteSource } : null,
      technology: e.hyperGeometricAnatomy ? { name: "Form", domain: "Hyper-geometric anatomy", summary: e.hyperGeometricAnatomy } : null,
      voice: {
        id: e.id,
        name: e.name,
        epithet: e.classification,
        star: e.dimensionality,
        home: e.phenomenologicalLocus,
        development: e.ontologicalStability,
        biochemistry: e.resonanceSubstrate,
        morphology: e.hyperGeometricAnatomy,
        communication: e.communicationMode,
        governance: e.categoryLabel,
        thesis: e.summary,
        society: e.phenomenologyAndEncounters,
        quote: e.pullQuote,
      },
    };
  }
  const n = Math.floor(((card.idx ?? 1) - 1) / 40);
  const r = (await chunk(n)).find((x) => x.i === card.id);
  if (!r) return null;
  const q = (r.q ?? null) as { t?: string; s?: string } | null;
  const tech = (r.tech ?? null) as { name?: string; domain?: string; sum?: string } | null;
  return {
    facts: [
      { label: "Star", value: s(r.star) },
      { label: "Sector", value: s(r.sector) },
      { label: "Homeworld", value: s(r.home) },
      { label: "Distance", value: typeof r.d === "number" ? `${r.d.toLocaleString("en-US")} light-years` : "" },
      { label: "Kardashev", value: s(r.kard) },
      { label: "Kinship", value: s(r.kinship) },
      { label: "Biochemistry", value: s(r.bio) },
      { label: "Form", value: s(r.morph) },
      { label: "Atmosphere", value: s(r.atm) },
      { label: "Governance", value: s(r.gov) },
      { label: "Communication", value: s(r.comm) },
      { label: "Population", value: s(r.pop) },
    ].filter((f) => f.value),
    thesis: s(r.thesis),
    society: [s(r.society), s(r.anat)].filter(Boolean).join(" "),
    chronicle: s(r.chron),
    quote: q?.t ? { text: q.t, source: s(q.s) } : null,
    technology: tech?.name ? { name: tech.name, domain: s(tech.domain), summary: s(tech.sum) } : null,
    voice: {
      id: card.id,
      name: card.name,
      epithet: card.epithet,
      star: s(r.star),
      home: s(r.home),
      development: s(r.kard),
      biochemistry: s(r.bio),
      morphology: s(r.morph),
      communication: s(r.comm),
      governance: s(r.gov),
      thesis: s(r.thesis),
      society: s(r.society),
      quote: q?.t ?? "",
    },
  };
}

export const artUrl = (file: string) => `/chronoscope/art/${file}`;

/** Entity plates use their original archive IDs and roles; no shared placeholders. */
export function cardArtUrl(card: CodexCard, view: CodexArtView): string | null {
  const active = activeArtView(card.kind, view);
  if (card.kind === "entity") {
    if (!/^(?:IDM|PRT|RLM|IFL|IFN)-\d{4}$/.test(card.id)) return null;
    return `/idm-archive/${card.id}/${active}.jpg`;
  }
  const file = card.art?.[active as ArtView] ?? card.art?.being;
  return file ? artUrl(file) : null;
}
