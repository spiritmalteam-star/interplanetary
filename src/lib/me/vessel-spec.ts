import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  THE VESSEL'S OWN GRAMMAR — the validated interaction spec.         */
/*                                                                     */
/*  THE OWNER'S DIRECTIVE (Interactive Vessel Evolution §2, §14): the   */
/*  Mirror gains instruments of expression — but through VALIDATED      */
/*  COMPONENT SPECIFICATIONS, never unrestricted generated code. This   */
/*  module is the grammar: one versioned spec, one discriminated union  */
/*  of kinds, one strict-but-forgiving parser. The renderer (Claude's   */
/*  lane) mounts only what this grammar admits; everything else is      */
/*  refused, quietly and honestly.                                      */
/*                                                                     */
/*  THE THREE LAWS OF THE GRAMMAR:                                      */
/*  1. VERSIONED — every spec carries v: 1; older houses may rest.     */
/*  2. BOUNDED — every collection is capped; every string is capped;   */
/*     an instrument that cannot be trusted is an instrument refused.  */
/*  3. HONEST — unknown kinds and malformed props never crash the      */
/*     vessel; parseVesselSpec returns null and the words stand alone. */
/*                                                                     */
/*  THE ROUND TRIP: the Mirror may end an answer with a fenced block    */
/*  (see vessel-extract.ts); the renderer paints it; the visitor's      */
/*  touches return as compact [vessel::…] lines inside the next         */
/*  message — the conversation remains the one transport.               */
/* ------------------------------------------------------------------ */

/* the shared bounds — one place, so the house's instruments breathe
   with the same discipline everywhere */
const TITLE = z.string().max(120);
const LABEL = z.string().max(80);
const SHORT = z.string().max(280);

const buttonSpec = z.object({
  id: z.string().min(1).max(40),
  label: LABEL,
  /** the button's own manner — hint | create | explore | turn (visual lane maps these) */
  manner: z.enum(["hint", "create", "explore", "turn"]).optional(),
});

const fieldSpec = z.object({
  id: z.string().min(1).max(40),
  label: LABEL,
  kind: z.enum(["text", "number", "choice"]).default("text"),
  value: z.union([z.string().max(200), z.number()]).optional(),
  options: z.array(LABEL).max(6).optional(),
});

export const vesselSpecSchema = z.discriminatedUnion("kind", [
  /* THE HANDS — beautiful contextual actions (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("actions"),
    title: TITLE.optional(),
    buttons: z.array(buttonSpec).min(1).max(6),
  }),

  /* THE DIAL — one adjustable variable with honest rails */
  z.object({
    v: z.literal(1),
    kind: z.literal("slider"),
    title: TITLE.optional(),
    label: LABEL,
    min: z.number(),
    max: z.number(),
    step: z.number().positive().default(1),
    value: z.number(),
    unit: z.string().max(12).optional(),
  }),

  /* THE FOLDING SCREEN — expandable information (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("reveal"),
    title: TITLE.optional(),
    sections: z
      .array(z.object({ title: LABEL, body: SHORT }))
      .min(1)
      .max(8),
  }),

  /* THE PALETTE — dynamic colour worlds (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("palette"),
    title: TITLE.optional(),
    colors: z
      .array(
        z.object({
          hex: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
          name: LABEL.optional(),
        })
      )
      .min(2)
      .max(12),
  }),

  /* THE CARDS — visual selection (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("cards"),
    title: TITLE.optional(),
    options: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          title: LABEL,
          body: SHORT.optional(),
          tint: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
        })
      )
      .min(2)
      .max(8),
  }),

  /* THE BRANCHES — navigable possibility tree (§2, §3, §7) */
  z.object({
    v: z.literal(1),
    kind: z.literal("tree"),
    title: TITLE.optional(),
    nodes: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          label: LABEL,
          body: SHORT.optional(),
          parent: z.string().max(40).optional(),
        })
      )
      .min(1)
      .max(48),
  }),

  /* THE RIVER — a timeline of movements (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("timeline"),
    title: TITLE.optional(),
    points: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          label: LABEL,
          when: LABEL.optional(),
          body: SHORT.optional(),
        })
      )
      .min(2)
      .max(24),
  }),

  /* THE TWO MIRRORS — side-by-side comparison (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("compare"),
    title: TITLE.optional(),
    left: z.object({ title: LABEL, points: z.array(SHORT).max(6) }),
    right: z.object({ title: LABEL, points: z.array(SHORT).max(6) }),
  }),

  /* THE CONSTELLATION — nodes and edges, a visual model (directive §2) */
  z.object({
    v: z.literal(1),
    kind: z.literal("diagram"),
    title: TITLE.optional(),
    nodes: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          label: LABEL,
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
        })
      )
      .min(2)
      .max(24),
    edges: z
      .array(
        z.object({
          from: z.string().max(40),
          to: z.string().max(40),
          label: LABEL.optional(),
        })
      )
      .max(32)
      .default([]),
  }),

  /* THE DESK — adjustable fields, the visitor writes back (§3, §4) */
  z.object({
    v: z.literal(1),
    kind: z.literal("field"),
    title: TITLE.optional(),
    fields: z.array(fieldSpec).min(1).max(6),
  }),

  /* THE GAUGE — one honest measure, breathing (HealX, Quantum) */
  z.object({
    v: z.literal(1),
    kind: z.literal("meter"),
    title: TITLE.optional(),
    label: LABEL,
    value: z.number().min(0),
    max: z.number().positive(),
    tone: z.enum(["calm", "alive", "deep"]).optional(),
  }),

  /* THE PLATE — a 2D procedural canvas the Mirror composes (§2, §5) */
  z.object({
    v: z.literal(1),
    kind: z.literal("canvas"),
    title: TITLE.optional(),
    width: z.number().int().min(80).max(1200).default(600),
    height: z.number().int().min(80).max(1200).default(400),
    background: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
    elements: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          type: z.enum(["rect", "circle", "line", "text"]),
          x: z.number(),
          y: z.number(),
          w: z.number().optional(),
          h: z.number().optional(),
          r: z.number().optional(),
          fill: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
          text: z.string().max(120).optional(),
          opacity: z.number().min(0).max(1).optional(),
        })
      )
      .min(1)
      .max(48),
  }),
]);

export type VesselSpec = z.infer<typeof vesselSpecSchema>;

/** the grammar's own size law — a spec larger than this is a monologue,
    not an instrument (8 KB of JSON is generous for any honest instrument) */
const SPEC_MAX_CHARS = 8192;

/**
 * THE QUIET GATE — validate raw input as a vessel spec. Returns the
 * parsed spec, or null when the thing is not an instrument: never an
 * error thrown into the visitor's conversation.
 */
export function parseVesselSpec(raw: unknown): VesselSpec | null {
  const verdict = vesselSpecSchema.safeParse(raw);
  if (!verdict.success) return null;
  if (JSON.stringify(verdict.data).length > SPEC_MAX_CHARS) return null;
  return verdict.data;
}

/** every kind the vessel admits today — the renderer's honest shelf */
export const VESSEL_KINDS = [
  "actions",
  "slider",
  "reveal",
  "palette",
  "cards",
  "tree",
  "timeline",
  "compare",
  "diagram",
  "field",
  "meter",
  "canvas",
] as const;

export type VesselKind = (typeof VESSEL_KINDS)[number];
