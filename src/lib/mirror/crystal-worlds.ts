/* THE CRYSTAL WORLDS — rooms whose crystal IS the interface.

   A world is data: its palette, its crown, its rim and the large irregular jewels that are the room's real tool buttons. Each jewel names the
   room's own existing chamber it opens (resolved in the host, never invented here). A mosaic piece listed here is entered as a full-viewport
   world instead of being laid inside the plain workspace plate. Art is decoration only (aria-hidden); every label is real HTML. */

export const WORLD_BASE = "/crystal-world";

export interface WorldJewel {
  /** the room's own chamber id (what the host opens) */
  id: string;
  /** the visible name (an i18n key) */
  label: string;
  /** file in the world's folder */
  art: string;
  /** natural size of the art */
  w: number;
  h: number;
}

export interface CrystalWorldDef {
  id: string;
  title: string;
  kicker: string;
  /** deep colour of the world (dark mode) and its light (pearl mode) */
  base: string;
  accent: string;
  dir: string;
  crown: { file: string; w: number; h: number };
  jewels: WorldJewel[];
}

/** keyed by the mosaic piece's id */
export const CRYSTAL_WORLDS: Record<string, CrystalWorldDef> = {
  particlex: {
    id: "particlex",
    title: "ParticleX",
    kicker: "Particle observation laboratory",
    base: "#1c2340",
    accent: "#c1caff",
    dir: "particlex",
    crown: { file: "crown.webp", w: 362, h: 339 },
    /* the five chambers ParticleX really has: the core conversation and its four places (Bio Mechanics, Scopes, Tools, Codex) */
    jewels: [
      { id: "chat", label: "The Core", art: "01-observe.webp", w: 374, h: 241 },
      { id: "scopes", label: "Scopes", art: "02-chambers.webp", w: 397, h: 217 },
      { id: "tools", label: "Tools", art: "03-experiments.webp", w: 334, h: 205 },
      { id: "biomech", label: "Bio Mechanics", art: "04-models.webp", w: 389, h: 248 },
      { id: "codex", label: "Codex", art: "05-sources.webp", w: 391, h: 227 },
    ],
  },
};

export function worldFor(fragmentId: string | null | undefined): CrystalWorldDef | null {
  return fragmentId ? CRYSTAL_WORLDS[fragmentId] ?? null : null;
}

export const worldArt = (def: CrystalWorldDef, file: string) => `${WORLD_BASE}/${def.dir}/${file}`;
export const sharedArt = (file: string) => `${WORLD_BASE}/shared/${file}`;
