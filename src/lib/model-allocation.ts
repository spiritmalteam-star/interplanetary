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
  interplanetary: "flash", // the Living Mirror chamber's own channel: the whole Mirror Entity rides the flash rung (the createMirror door exists for exactly this)
  hyperx: "flash",
  forge: "flash", // the Invent book's own line
  manifesting: "flash",
  quantum: "flash",
  healx: "flash",
  evolvemed: "flash", // the evolved medical field (HealX)
};

const BY_OPERATION: Record<string, ModelTier> = {
  akashic: "lite",
  mirror_scope: "lite", // the Orb's scopes: fast light rung (was the slow free Z.ai flash — up to 70 s a reply)
  orb_cables: "lite", // the Orb's cables: small, quick
  orb_branches: "lite", // the branches board: small, quick
  orb_grow: "lite", // the learning tree: one short answer and three questions
  akashic_chat: "lite",
  codex_chat: "lite", // a civilization's voice: conversation rides the light rung
  dream_book: "flash",
  memory_ab: "flash", // the controlled comparison runs on the Books rung
  invent_tool: "flash",
  forge: "flash",
  manifest: "flash",
  particlex: "flash", // the Quantum narrator
  evolve_med: "flash", // HealX
};

/* FOUNDER OVERRIDES — stored in PlatformConfig `model_allocation` as
   { modes: { hyperx: "lite" }, operations: { dream_book: "zai" } }.
   "lite" | "flash" pick a Gemini rung; "zai" (or null) pins the key to
   the fallback provider. Anything malformed is ignored, so a bad edit
   can never break routing: the built-in table above stays the default. */
export interface AllocationOverrides {
  modes: Record<string, ModelTier | null>;
  operations: Record<string, ModelTier | null>;
}
export const NO_OVERRIDES: AllocationOverrides = { modes: {}, operations: {} };

const KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;
function parseTable(raw: unknown): Record<string, ModelTier | null> {
  const out: Record<string, ModelTier | null> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!KEY_RE.test(k)) continue;
    if (v === "lite" || v === "flash") out[k] = v;
    else if (v === "zai" || v === null) out[k] = null;
  }
  return out;
}
export function parseAllocationOverrides(raw: unknown): AllocationOverrides {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { modes: parseTable(o.modes), operations: parseTable(o.operations) };
}

let active: AllocationOverrides = NO_OVERRIDES;
export function setAllocationOverrides(o: AllocationOverrides): void {
  active = o;
}

export function tierForMode(mode: string | null | undefined): ModelTier | undefined {
  if (!mode) return undefined;
  if (Object.prototype.hasOwnProperty.call(active.modes, mode)) return active.modes[mode] ?? undefined;
  return BY_MODE[mode];
}

export function tierForOperation(op: string | null | undefined): ModelTier | undefined {
  if (!op) return undefined;
  if (Object.prototype.hasOwnProperty.call(active.operations, op)) return active.operations[op] ?? undefined;
  return BY_OPERATION[op];
}

/* GEMINI'S THINKING SHARES THE OUTPUT BUDGET — on the flash rung the
   default dynamic thinking spent most of max_tokens (a measured HyperX
   answer came back at 900 characters after 23 s). "low" is accepted by
   Gemini 3 Flash on the OpenAI-compatible door ("minimal" is rejected
   there); the light rung answers fast on its own and is left alone. A
   400 for any reason falls to Z.ai, so a wrong value can never strand
   a visitor. */
export function geminiReasoningEffort(provider: string, model: string): "low" | undefined {
  return provider === "gemini" && !/lite/i.test(model) ? "low" : undefined;
}

/* ------------------------------------------------------------------ */
/*  THE CREATIVE LAW (Dream Book) — no silent substitution.            */
/*                                                                     */
/*  A manuscript is written by the rung the founder allocated          */
/*  (gemini-3.5-flash for `dream_book`). If that rung cannot answer,   */
/*  the creation PAUSES with its state preserved; it is never handed   */
/*  to Z.ai (or any other model) unless the founder has explicitly     */
/*  authorised it — by pinning the operation to "zai" in the           */
/*  allocation table, which is the same explicit authority.            */
/* ------------------------------------------------------------------ */
const STRICT_CREATIVE_OPS = new Set(["dream_book"]);

export function isStrictCreativeOperation(op: string | null | undefined): boolean {
  return !!op && STRICT_CREATIVE_OPS.has(op);
}

export interface CreativeRouting {
  ok: boolean;
  /** the rung the manuscript will be written by (undefined = founder pinned another provider) */
  tier: ModelTier | undefined;
  /** why it cannot proceed, when it cannot */
  reason?: "gemini-not-configured";
}
/** Decide, before any generation, whether a strict creative operation may begin. */
export function creativeRouting(op: string, geminiConfigured: boolean): CreativeRouting {
  const tier = tierForOperation(op);
  if (!isStrictCreativeOperation(op)) return { ok: true, tier };
  /* the founder pinned this operation to another provider: that is the authorisation */
  if (!tier) return { ok: true, tier };
  if (!geminiConfigured) return { ok: false, tier, reason: "gemini-not-configured" };
  return { ok: true, tier };
}

export const CREATIVE_PAUSED_CODE = "creative_model_unavailable";
export class CreativeModelUnavailableError extends Error {
  code = CREATIVE_PAUSED_CODE;
  constructor(message = "The creative model is unavailable; the creation is paused and its state is preserved.") {
    super(message);
    this.name = "CreativeModelUnavailableError";
  }
}
