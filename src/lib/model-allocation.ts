/* ------------------------------------------------------------------ */
/*  THE FOUNDER'S MODEL ALLOCATION (3 Dec 2026) — which workspace      */
/*  speaks through which Gemini rung. Pure, no I/O, testable.          */
/*                                                                     */
/*   lite   gemini-3.1-flash-lite  Mirror (and Mirror Prime's own      */
/*                                 ordinary talk), Akashic             */
/*   flash  gemini-3.5-flash       HyperX, Books, Invent, Quantum,     */
/*                                 HealX, Manifest                     */
/*   (none)                        everything else keeps its existing  */
/*                                 assignment — Z.ai — until the       */
/*                                 founder assigns it                  */
/*                                                                     */
/*  Two keys are read: the transmission door's `mode` (one door, many  */
/*  scopes) and the metered `operation` name of every other door.      */
/* ------------------------------------------------------------------ */

export type ModelTier = "lite" | "flash";

const BY_MODE: Record<string, ModelTier> = {
  mirror: "lite",
  absolute: "lite",
  omni: "lite", // Mirror Prime's ordinary conversation stays on the light rung
  hyperx: "flash",
  forge: "flash", // the Invent book's own line
  manifesting: "flash",
  quantum: "flash",
  healx: "flash",
  evolvemed: "flash", // the evolved medical field (HealX)
};

const BY_OPERATION: Record<string, ModelTier> = {
  akashic: "lite",
  akashic_chat: "lite",
  dream_book: "flash",
  invent_tool: "flash",
  forge: "flash",
  manifest: "flash",
  particlex: "flash", // the Quantum narrator
  evolve_med: "flash", // HealX
};

export function tierForMode(mode: string | null | undefined): ModelTier | undefined {
  return mode ? BY_MODE[mode] : undefined;
}

export function tierForOperation(op: string | null | undefined): ModelTier | undefined {
  return op ? BY_OPERATION[op] : undefined;
}
