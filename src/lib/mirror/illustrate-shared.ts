/* ------------------------------------------------------------------ */
/*  ILLUSTRATED ANSWERS — what the server and the screen share         */
/*  (founder, 2026-12-17). A finished Mirror answer may be crystallised */
/*  into 5–8 scenes, painted as ONE grid image and cut into pictures,  */
/*  each tied to the paragraph it belongs to.                          */
/* ------------------------------------------------------------------ */

/** the scopes whose answers may be illustrated (null = the central Mirror). Never the Aether (music is its picture), never the
    Interplanetary (the Codex is its picture); the Book only when its own setting asks for an illustrated book. */
export const ILLUSTRATE_SCOPES: readonly (string | null)[] = [null, "akashic", "healx", "evolvemed", "hyperx", "particlex", "manifest", "invent", "book"];
export const illustratable = (scope: string | null) => ILLUSTRATE_SCOPES.includes(scope);

export type IllustrateSize = "1K" | "2K";

/** the paragraphs of an answer, exactly as both sides count them (blank-line separated, empty ones dropped) */
export function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/u)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** the grid one picture holds: 5–6 scenes → 3 × 2, 7–8 → 4 × 2 */
export function gridFor(n: number): { cols: number; rows: number; aspect: "3:2" | "16:9" } {
  return n <= 6 ? { cols: 3, rows: 2, aspect: "3:2" } : { cols: 4, rows: 2, aspect: "16:9" };
}

export interface Illustration {
  /** the paragraph (0-based) the picture belongs to */
  p: number;
  /** a short line saying what it shows (its alt text) */
  alt: string;
  src: string;
}
