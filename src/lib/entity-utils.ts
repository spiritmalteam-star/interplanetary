import type { DossierKind, EntityDossier } from "@/lib/mirror-types";
import { civEntities } from "@/lib/data/entities-civ";
import { interdimEntities } from "@/lib/data/entities-interdim";

/* The light half (image paths, scope theme) lives in ./entity-theme so a room
   that only needs a picture path or a scope's colours never pulls the archives.
   Re-exported here: every existing import keeps working. */
export { entityImage, groupImage, sectionImage, SCOPE_META } from "./entity-theme";
export type { ScopeOrnament } from "./entity-theme";

/* ---------------- lookups ---------------- */

export function findEntity(
  kind: DossierKind,
  id: string
): EntityDossier | null {
  const source = kind === "civilization" ? civEntities : interdimEntities;
  return source.find((e) => e.id === id) ?? null;
}

/** Search named representatives across one archive (name / origin / specialty). */
export function searchEntities(
  kind: DossierKind,
  query: string,
  limit = 14
): EntityDossier[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const source = kind === "civilization" ? civEntities : interdimEntities;
  const results: EntityDossier[] = [];
  for (const e of source) {
    if (
      e.name.toLowerCase().includes(q) ||
      e.origin.toLowerCase().includes(q) ||
      e.specialty.toLowerCase().includes(q)
    ) {
      results.push(e);
      if (results.length >= limit) break;
    }
  }
  return results;
}
