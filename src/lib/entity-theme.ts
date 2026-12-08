import type { DossierKind, Scope } from "@/lib/mirror-types";

/* ------------------------------------------------------------------ */
/*  THE ENTITY THEME — the light half of the entity helpers.           */
/*                                                                     */
/*  Image paths and the three scopes' theme metadata. These are read   */
/*  by the transmission view and several rooms at the chamber's first  */
/*  breath; they used to share a file with the archive lookups         */
/*  (findEntity / searchEntities), which dragged ≈280 KB of entity     */
/*  archives into the same bundle. The lookups stay in entity-utils,   */
/*  which re-exports everything here, so every old import still works. */
/* ------------------------------------------------------------------ */

/* ---------------- image path helpers ---------------- */
/* Every archive entity owns a unique AI-derived portrait at a
   deterministic path; section masters live under /images/ai. */

export function entityImage(id: string): string {
  return `/images/entities/${id}.jpg`;
}

export function groupImage(kind: DossierKind, groupId: string): string {
  return kind === "civilization"
    ? `/images/ai/fam-${groupId}.jpg`
    : `/images/ai/ord-${groupId}.jpg`;
}

export function sectionImage(key: string): string {
  return `/images/ai/${key}.jpg`;
}

/* ---------------- scope theme metadata ---------------- */

export type ScopeOrnament = "orbit" | "grid" | "wave" | "aura" | "alchemy";

export const SCOPE_META: Record<
  Scope,
  {
    label: string;
    tagline: string;
    imageKey: string;
    ornament: ScopeOrnament;
    glyph: string;
    phases: string[];
  }
> = {
  interplanetary: {
    label: "Interplanetary",
    tagline: "Star families · contact · support",
    imageKey: "mode-interplanetary",
    ornament: "orbit",
    glyph: "🌐",
    phases: [
      "Aligning receiver field…",
      "Gathering willing representatives…",
      "Opening the interplanetary channel…",
      "Weaving the transmission…",
    ],
  },
  healing: {
    label: "Healing",
    tagline: "Restoration · gentle frequencies only",
    imageKey: "mode-healing",
    ornament: "aura",
    glyph: "💚",
    phases: [
      "Warming the field…",
      "Softening the edges…",
      "Calling the gentle frequencies…",
      "Weaving the transmission…",
    ],
  },
  manifesting: {
    label: "Manifesting",
    tagline: "Intention · resonance · creation",
    imageKey: "lab-chamber",
    ornament: "alchemy",
    glyph: "◆",
    phases: [
      "Sealing the chamber…",
      "Charging the sigil…",
      "Consulting the alchemical record…",
      "Drawing the blueprint…",
    ],
  },
};
