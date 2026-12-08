/* ------------------------------------------------------------------ */
/*  THE FAMILIES OF THE HOUSE — the grove's small constant.            */
/*                                                                     */
/*  The tree's families (and the accent each wears) are read by the    */
/*  store's mix keeping and the settings room. They lived beside the   */
/*  grove's generators in suggestion-banks.ts, so the store pulled the */
/*  whole 55 KB generator into the frame's first bundle to read seven  */
/*  keys. They live here now; suggestion-banks re-exports them, so     */
/*  every existing import keeps working.                               */
/* ------------------------------------------------------------------ */

import type { BranchId } from "./suggestion-tree";

export interface TreeFamily {
  /** Stable key (the mix, the compass chips, the persistence). */
  key: string;
  /** The BranchId whose bank feeds this family. */
  category: BranchId;
  /** The family's own light — rope + section color (text stays one). */
  accent: string;
}

/** The families of the one house — the compass speaks them by key. */
export const TREE_FAMILIES: TreeFamily[] = [
  { key: "interplanetary", category: "interplanetary", accent: "#22d3ee" },
  { key: "manifest", category: "manifesting", accent: "#f59e0b" },
  { key: "quantum", category: "quantum", accent: "#a78bfa" },
  { key: "evolvemed", category: "evolvemed", accent: "#34d399" },
  { key: "invent", category: "invent", accent: "#fb7185" },
  { key: "healing", category: "healing", accent: "#2dd4bf" },
  { key: "artx", category: "artx", accent: "#e879f9" },
];

/** The accent a family wears — unknown keys fall to the house light. */
export function familyAccent(key: string | null | undefined): string | null {
  if (!key) return null;
  return TREE_FAMILIES.find((f) => f.key === key)?.accent ?? null;
}
