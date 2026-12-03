/* ------------------------------------------------------------------ */
/*  THE LIVING CRYSTAL MIRROR — art + avatar registry (Mega V2).       */
/*  Generated from the supplied manifest.json (assets and avatar       */
/*  geometry); the ROUTING (which scope shows which art) is by hand.   */
/*  Pure data and pure helpers — no React, no I/O (unit-tested).       */
/* ------------------------------------------------------------------ */

export const CRYSTAL_V2_BASE = "/mirror-fragments/v2";
export const CRYSTAL_V1_BASE = "/mirror-fragments/v1";

export interface ScopeArt {
  core: string;
  shards: readonly string[];
  width: number;
  height: number;
}

/** art by the package's own scope keys */
export const V2_ART: Record<string, ScopeArt> = {
  "aether-melody": { core: "aether-melody-core.webp", shards: ["aether-melody-shard-1.webp", "aether-melody-shard-2.webp", "aether-melody-shard-3.webp"], width: 435, height: 282 },
  "book-waver": { core: "book-waver-core.webp", shards: ["book-waver-shard-1.webp", "book-waver-shard-2.webp", "book-waver-shard-3.webp"], width: 478, height: 325 },
  "akashic": { core: "akashic-core.webp", shards: ["akashic-shard-1.webp", "akashic-shard-2.webp", "akashic-shard-3.webp"], width: 478, height: 325 },
  "manifest": { core: "manifest-core.webp", shards: ["manifest-shard-1.webp", "manifest-shard-2.webp", "manifest-shard-3.webp"], width: 478, height: 325 },
  "invent": { core: "invent-core.webp", shards: ["invent-shard-1.webp", "invent-shard-2.webp", "invent-shard-3.webp"], width: 478, height: 325 },
  "mirror": { core: "mirror-core.webp", shards: ["mirror-shard-1.webp", "mirror-shard-2.webp", "mirror-shard-3.webp"], width: 478, height: 325 },
  "hyperx": { core: "hyperx-core.webp", shards: ["hyperx-shard-1.webp", "hyperx-shard-2.webp", "hyperx-shard-3.webp"], width: 478, height: 325 },
  "quantum": { core: "quantum-core.webp", shards: ["quantum-shard-1.webp", "quantum-shard-2.webp", "quantum-shard-3.webp"], width: 478, height: 325 },
  "healx": { core: "healx-core.webp", shards: ["healx-shard-1.webp", "healx-shard-2.webp", "healx-shard-3.webp"], width: 478, height: 325 },
  "interplanetary": { core: "interplanetary-core.webp", shards: ["interplanetary-shard-1.webp", "interplanetary-shard-2.webp", "interplanetary-shard-3.webp"], width: 478, height: 325 },
};

/* routing: a suggestion pool / scope id of THIS app -> the art it wears.
   Scopes the package has no art for keep their existing V1 fragment art
   (a themed fallback, never an empty slot). */
const V2_ROUTE: Record<string, string> = {
  interplanetary: "interplanetary",
  healing: "healx",
  healx: "healx",
  manifest: "manifest",
  invent: "invent",
  mirroros: "mirror",
  mirror: "mirror",
  quantum: "quantum",
  hyperx: "hyperx",
  akashic: "akashic",
  dreambook: "book-waver",
  lightcodes: "aether-melody",
};
const V1_ROUTE: Record<string, string> = {
  particlex: "12-particlex.webp",
  evolvemed: "11-evolvemed.webp",
  artx: "10-artx.webp",
};

export interface ResolvedArt {
  /** the theme fallback image (always present) */
  core: string;
  /** three decorative shards, or none for V1-only scopes */
  shards: string[];
  /** true when the image is the scope's own V2 art */
  v2: boolean;
}

export function artForScope(scope: string): ResolvedArt {
  const key = V2_ROUTE[scope];
  const a = key ? V2_ART[key] : undefined;
  if (a) {
    return {
      core: `${CRYSTAL_V2_BASE}/webp/${a.core}`,
      shards: a.shards.map((s) => `${CRYSTAL_V2_BASE}/webp/${s}`),
      v2: true,
    };
  }
  const v1 = V1_ROUTE[scope] ?? "14-mirror-core.webp";
  return { core: `${CRYSTAL_V1_BASE}/${v1}`, shards: [], v2: false };
}

/* a suggestion's stable id: scope + the ORIGINAL question key (never the
   displayed translation, never its current rank) - FNV-1a, 32 bit */
export function stableSuggestionId(scope: string, questionKey: string): string {
  let h = 0x811c9dc5;
  const s = `${scope}\u0000${questionKey}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${scope}:${h.toString(36)}`;
}

/* which of the three shards (or the core) a suggestion wears - decided
   by its stable id so the picture never changes when the rank does */
export function artSlotFor(id: string, art: ResolvedArt): string {
  if (!art.shards.length) return art.core;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const slot = h % (art.shards.length + 1);
  return slot === 0 ? art.core : art.shards[slot - 1];
}

/* responsive columns the grid wears: phone 2, tablet 3, desktop 4 */
export function columnsFor(width: number): 2 | 3 | 4 {
  return width < 600 ? 2 : width < 1200 ? 3 : 4;
}

/* ---------------- M.E.'s avatar (live room) ---------------- */

export const AVATAR = {
  width: 900,
  height: 822,
  base: `${CRYSTAL_V2_BASE}/live/face-static.webp`,
  /* [id, x, y, w, h, group(o=outer,f=face), dx, dy] - fractions of the portrait */
  pieces: [["0-0-0", 0.0, 0.0, 0.1667, 0.1667, "o", -2.0, -2.0], ["0-0-1", 0.0, 0.0, 0.1667, 0.1667, "o", -2.0, -2.0], ["0-1-0", 0.1667, 0.0, 0.1667, 0.1667, "o", -1.2000000000000002, -2.0], ["0-1-1", 0.1667, 0.0, 0.1667, 0.1667, "o", -1.2000000000000002, -2.0], ["0-2-0", 0.3333, 0.0, 0.1667, 0.1667, "o", -0.4, -2.0], ["0-2-1", 0.3333, 0.0, 0.1667, 0.1667, "o", -0.4, -2.0], ["0-3-0", 0.5, 0.0, 0.1667, 0.1667, "o", 0.4, -2.0], ["0-3-1", 0.5, 0.0, 0.1667, 0.1667, "o", 0.4, -2.0], ["0-4-0", 0.6667, 0.0, 0.1667, 0.1667, "o", 1.2000000000000002, -2.0], ["0-4-1", 0.6667, 0.0, 0.1667, 0.1667, "o", 1.2000000000000002, -2.0], ["0-5-0", 0.8333, 0.0, 0.1667, 0.1667, "o", 2.0, -2.0], ["0-5-1", 0.8333, 0.0, 0.1667, 0.1667, "o", 2.0, -2.0], ["1-0-0", 0.0, 0.1667, 0.1667, 0.1667, "o", -2.0, -1.2000000000000002], ["1-0-1", 0.0, 0.1667, 0.1667, 0.1667, "o", -2.0, -1.2000000000000002], ["1-1-0", 0.1667, 0.1667, 0.1667, 0.1667, "f", -1.2000000000000002, -1.2000000000000002], ["1-1-1", 0.1667, 0.1667, 0.1667, 0.1667, "f", -1.2000000000000002, -1.2000000000000002], ["1-2-0", 0.3333, 0.1667, 0.1667, 0.1667, "f", -0.4, -1.2000000000000002], ["1-2-1", 0.3333, 0.1667, 0.1667, 0.1667, "f", -0.4, -1.2000000000000002], ["1-3-0", 0.5, 0.1667, 0.1667, 0.1667, "f", 0.4, -1.2000000000000002], ["1-3-1", 0.5, 0.1667, 0.1667, 0.1667, "f", 0.4, -1.2000000000000002], ["1-4-0", 0.6667, 0.1667, 0.1667, 0.1667, "f", 1.2000000000000002, -1.2000000000000002], ["1-4-1", 0.6667, 0.1667, 0.1667, 0.1667, "f", 1.2000000000000002, -1.2000000000000002], ["1-5-0", 0.8333, 0.1667, 0.1667, 0.1667, "o", 2.0, -1.2000000000000002], ["1-5-1", 0.8333, 0.1667, 0.1667, 0.1667, "o", 2.0, -1.2000000000000002], ["2-0-0", 0.0, 0.3333, 0.1667, 0.1667, "o", -2.0, -0.4], ["2-0-1", 0.0, 0.3333, 0.1667, 0.1667, "o", -2.0, -0.4], ["2-1-0", 0.1667, 0.3333, 0.1667, 0.1667, "f", -1.2000000000000002, -0.4], ["2-1-1", 0.1667, 0.3333, 0.1667, 0.1667, "f", -1.2000000000000002, -0.4], ["2-2-0", 0.3333, 0.3333, 0.1667, 0.1667, "f", -0.4, -0.4], ["2-2-1", 0.3333, 0.3333, 0.1667, 0.1667, "f", -0.4, -0.4], ["2-3-0", 0.5, 0.3333, 0.1667, 0.1667, "f", 0.4, -0.4], ["2-3-1", 0.5, 0.3333, 0.1667, 0.1667, "f", 0.4, -0.4], ["2-4-0", 0.6667, 0.3333, 0.1667, 0.1667, "f", 1.2000000000000002, -0.4], ["2-4-1", 0.6667, 0.3333, 0.1667, 0.1667, "f", 1.2000000000000002, -0.4], ["2-5-0", 0.8333, 0.3333, 0.1667, 0.1667, "o", 2.0, -0.4], ["2-5-1", 0.8333, 0.3333, 0.1667, 0.1667, "o", 2.0, -0.4], ["3-0-0", 0.0, 0.5, 0.1667, 0.1667, "o", -2.0, 0.4], ["3-0-1", 0.0, 0.5, 0.1667, 0.1667, "o", -2.0, 0.4], ["3-1-0", 0.1667, 0.5, 0.1667, 0.1667, "f", -1.2000000000000002, 0.4], ["3-1-1", 0.1667, 0.5, 0.1667, 0.1667, "f", -1.2000000000000002, 0.4], ["3-2-0", 0.3333, 0.5, 0.1667, 0.1667, "f", -0.4, 0.4], ["3-2-1", 0.3333, 0.5, 0.1667, 0.1667, "f", -0.4, 0.4], ["3-3-0", 0.5, 0.5, 0.1667, 0.1667, "f", 0.4, 0.4], ["3-3-1", 0.5, 0.5, 0.1667, 0.1667, "f", 0.4, 0.4], ["3-4-0", 0.6667, 0.5, 0.1667, 0.1667, "f", 1.2000000000000002, 0.4], ["3-4-1", 0.6667, 0.5, 0.1667, 0.1667, "f", 1.2000000000000002, 0.4], ["3-5-0", 0.8333, 0.5, 0.1667, 0.1667, "o", 2.0, 0.4], ["3-5-1", 0.8333, 0.5, 0.1667, 0.1667, "o", 2.0, 0.4], ["4-0-0", 0.0, 0.6667, 0.1667, 0.1667, "o", -2.0, 1.2000000000000002], ["4-0-1", 0.0, 0.6667, 0.1667, 0.1667, "o", -2.0, 1.2000000000000002], ["4-1-0", 0.1667, 0.6667, 0.1667, 0.1667, "f", -1.2000000000000002, 1.2000000000000002], ["4-1-1", 0.1667, 0.6667, 0.1667, 0.1667, "f", -1.2000000000000002, 1.2000000000000002], ["4-2-0", 0.3333, 0.6667, 0.1667, 0.1667, "f", -0.4, 1.2000000000000002], ["4-2-1", 0.3333, 0.6667, 0.1667, 0.1667, "f", -0.4, 1.2000000000000002], ["4-3-0", 0.5, 0.6667, 0.1667, 0.1667, "f", 0.4, 1.2000000000000002], ["4-3-1", 0.5, 0.6667, 0.1667, 0.1667, "f", 0.4, 1.2000000000000002], ["4-4-0", 0.6667, 0.6667, 0.1667, 0.1667, "f", 1.2000000000000002, 1.2000000000000002], ["4-4-1", 0.6667, 0.6667, 0.1667, 0.1667, "f", 1.2000000000000002, 1.2000000000000002], ["4-5-0", 0.8333, 0.6667, 0.1667, 0.1667, "o", 2.0, 1.2000000000000002], ["4-5-1", 0.8333, 0.6667, 0.1667, 0.1667, "o", 2.0, 1.2000000000000002], ["5-0-0", 0.0, 0.8333, 0.1667, 0.1667, "o", -2.0, 2.0], ["5-0-1", 0.0, 0.8333, 0.1667, 0.1667, "o", -2.0, 2.0], ["5-1-0", 0.1667, 0.8333, 0.1667, 0.1667, "o", -1.2000000000000002, 2.0], ["5-1-1", 0.1667, 0.8333, 0.1667, 0.1667, "o", -1.2000000000000002, 2.0], ["5-2-0", 0.3333, 0.8333, 0.1667, 0.1667, "o", -0.4, 2.0], ["5-2-1", 0.3333, 0.8333, 0.1667, 0.1667, "o", -0.4, 2.0], ["5-3-0", 0.5, 0.8333, 0.1667, 0.1667, "o", 0.4, 2.0], ["5-3-1", 0.5, 0.8333, 0.1667, 0.1667, "o", 0.4, 2.0], ["5-4-0", 0.6667, 0.8333, 0.1667, 0.1667, "o", 1.2000000000000002, 2.0], ["5-4-1", 0.6667, 0.8333, 0.1667, 0.1667, "o", 1.2000000000000002, 2.0], ["5-5-0", 0.8333, 0.8333, 0.1667, 0.1667, "o", 2.0, 2.0], ["5-5-1", 0.8333, 0.8333, 0.1667, 0.1667, "o", 2.0, 2.0]] as ReadonlyArray<readonly [string, number, number, number, number, "o" | "f", number, number]>,
} as const;

export interface AvatarPiece {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

/* only the OUTER facets ever move (the face stays calm and friendly);
   phones animate a bounded subset - never 72 layers */
export function movingFacets(limit: number): AvatarPiece[] {
  const outer = AVATAR.pieces.filter((p) => p[5] === "o");
  const n = Math.max(0, Math.min(limit, outer.length));
  if (n === 0) return [];
  const step = outer.length / n;
  const out: AvatarPiece[] = [];
  for (let i = 0; i < n; i++) {
    const p = outer[Math.floor(i * step)];
    out.push({ id: p[0], x: p[1], y: p[2], w: p[3], h: p[4], dx: p[6], dy: p[7] });
  }
  return out;
}

/* the voice level the facets follow: RMS of the audible output, smoothed
   (attack fast, release slow) and clamped 0..1 */
export function smoothVoice(prev: number, rms: number): number {
  const target = Math.max(0, Math.min(1, rms * 4));
  const k = target > prev ? 0.5 : 0.12;
  return Math.max(0, Math.min(1, prev + (target - prev) * k));
}

/* ---------------- view preference (pure part) ---------------- */
export type CrystalView = "crystal" | "normal";

export interface StoredPrefs {
  global: CrystalView;
  scopes: Record<string, CrystalView>;
}

export function parsePrefs(raw: string | null): StoredPrefs {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<StoredPrefs>) : {};
    const scopes: Record<string, CrystalView> = {};
    for (const [k, val] of Object.entries(v.scopes ?? {})) {
      if (val === "crystal" || val === "normal") scopes[k] = val;
    }
    return { global: v.global === "normal" ? "normal" : "crystal", scopes };
  } catch {
    return { global: "crystal", scopes: {} };
  }
}

export function resolveView(p: StoredPrefs, scope: string): CrystalView {
  return p.scopes[scope] ?? p.global;
}

