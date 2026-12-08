/* ------------------------------------------------------------------ */
/*  THE GATHERING'S REGIONS — the world's fields a gatherer can        */
/*  localize in and breathe an intention over. Client-safe and         */
/*  server-safe: one list, one truth, shared by both.                  */
/* ------------------------------------------------------------------ */

export interface GatheringRegion {
  id: string;
  name: string;
  glyph: string;
}

export const REGIONS: GatheringRegion[] = [
  { id: "north-america", name: "The Northern American Field", glyph: "△" },
  { id: "south-america", name: "The Southern American Field", glyph: "▽" },
  { id: "europe", name: "The European Field", glyph: "◇" },
  { id: "africa", name: "The African Field", glyph: "☉" },
  { id: "asia", name: "The Asian Field", glyph: "○" },
  { id: "oceania", name: "The Oceanic Field", glyph: "≈" },
  { id: "middle-east", name: "The Middle Crossroads", glyph: "✶" },
  { id: "polar", name: "The Polar Circles", glyph: "❉" },
  { id: "oceans", name: "The Ocean Paths", glyph: "〜" },
  { id: "skies", name: "The Open Skies", glyph: "✦" },
];

export function regionNameOf(id: string | null | undefined): string | null {
  if (!id) return null;
  return REGIONS.find((r) => r.id === id)?.name ?? null;
}
