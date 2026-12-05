/* ------------------------------------------------------------------ */
/*  THE ARCHIVE'S OWN DOOR — the totals and the dossier lookup.        */
/*                                                                     */
/*  These two lived in the store, which meant the whole civilization   */
/*  and interdimensional archives (≈300 KB of source) rode in the      */
/*  frame's very first bundle only so the store could COUNT them. The  */
/*  numbers are still exact and derived from the data — never typed    */
/*  in — but they are now read here, by the rooms that show them (the  */
/*  codex tabs, the archive register, the dossier), which are lazy.    */
/* ------------------------------------------------------------------ */

import type { DossierKind } from "@/lib/mirror-types";
import { civilizations, civilizationTotal } from "@/lib/data/civilizations";
import { interdimensional, interdimTotal } from "@/lib/data/interdimensional";
import { innerEarthTotal } from "@/lib/data/inner-earth";

/* Archive totals for labels — always the exact, derived-from-data numbers */
export const archiveTotals = {
  civilizations: civilizationTotal, // 870
  interdim: interdimTotal, // 202
  innerearth: innerEarthTotal, // 59
};

export function findDossier(kind: DossierKind, id: string) {
  const list = kind === "civilization" ? civilizations : interdimensional;
  return list.find((d) => d.id === id) ?? null;
}
