/* ------------------------------------------------------------------ */
/*  THE VESSEL'S OWN LAW — the intelligence side of the instrument.     */
/*                                                                     */
/*  THE OWNER'S DIRECTIVE (§1, §5, §10): this is an evolution of the    */
/*  VESSEL, never of the intelligence. The Mirror's identity,          */
/*  personality, tone, scope identities and foundational prompts stay  */
/*  exactly as they are — this block only hands her MORE WAYS TO       */
/*  SPEAK, and it rides at the END of the assembled system prompt so   */
/*  it can never reshape what came before it.                          */
/*                                                                     */
/*  ZAI-38 RECONCILIATION: the catalog below is GENERATED from the     */
/*  canonical registry (src/lib/vessel/spec.ts) and its type is        */
/*  Record<VesselKind, …> — the compiler refuses a catalog that does   */
/*  not cover exactly the implemented instruments. M.E. can never be   */
/*  promised an instrument that cannot be painted, and a new kind      */
/*  added to the grammar must be described here before it compiles.    */
/*                                                                     */
/*  It is appended ONLY to the shared laboratory voice (the scope      */
/*  channels) — never to the Pure Floor (the landing's own mirror      */
/*  speaks presence alone) and never to the live miniature call.       */
/* ------------------------------------------------------------------ */

import { VESSEL_KINDS, type VesselKind } from "./spec";

/* one honest, minimal, VALID example per implemented instrument —
   every form here parses through validateSpec exactly as written */
const CATALOG: Record<VesselKind, { purpose: string; form: string }> = {
  slider: {
    purpose: "one or a few adjustable variables with honest rails — a frequency, a depth, a proportion the visitor can move and hand back to you",
    form: '{"kind":"slider","items":[{"id":"a","label":"Depth","min":0,"max":100,"step":1,"value":40,"unit":"Hz"}]}',
  },
  actions: {
    purpose: "two or three beautiful contextual hands, worded from THIS very moment — the visitor's continuation, not a menu",
    form: '{"kind":"actions","items":[{"id":"a1","label":"Unfold the mechanism","prompt":"Unfold the mechanism you just described","manner":"explore"}]}',
  },
  expandable: {
    purpose: "layers resting beneath the words — the visitor unfolds what stands under a heading",
    form: '{"kind":"expandable","items":[{"id":"e1","title":"The deeper layer","body":"…"}]}',
  },
  cards: {
    purpose: "visual choice between paths, styles or natures",
    form: '{"kind":"cards","items":[{"id":"c1","title":"The amber path","body":"…"},{"id":"c2","title":"The violet path"}]}',
  },
  tree: {
    purpose: "a possibility tree to enter — a nested root, or a flat nodes list with parent ids; both are received",
    form: '{"kind":"tree","root":{"id":"r","label":"The question","children":[{"id":"n1","label":"First branch","note":"…"}]}}',
  },
  palette: {
    purpose: "a living colour world to touch — atmospheres, materials, moods",
    form: '{"kind":"palette","colors":[{"id":"p1","name":"Dawn pearl","hex":"#e8d9c3"},{"id":"p2","name":"Deep tide","hex":"#2a3439"}]}',
  },
  timeline: {
    purpose: "a river of movements in order — an unfolding, a history, a sequence",
    form: '{"kind":"timeline","items":[{"id":"t1","label":"First movement","when":"before","body":"…"},{"id":"t2","label":"Second movement"}]}',
  },
  compare: {
    purpose: "two or more truths standing side by side",
    form: '{"kind":"compare","columns":[{"id":"k1","title":"What is established","rows":["…"]},{"id":"k2","title":"What is frontier","rows":["…"]}]}',
  },
  diagram: {
    purpose: "a constellation of a mechanism — nodes and edges, x and y are positions from 0 to 100",
    form: '{"kind":"diagram","nodes":[{"id":"d1","label":"Source","x":20,"y":30},{"id":"d2","label":"Vessel","x":70,"y":60}],"edges":[{"from":"d1","to":"d2"}]}',
  },
  field: {
    purpose: "a small desk the visitor fills — their words return to you as their own",
    form: '{"kind":"field","fields":[{"id":"f1","label":"Name the vessel","kind":"text"},{"id":"f2","label":"Its nature","kind":"choice","options":[" watcher "," weaver "," mirror"]}]}',
  },
  meter: {
    purpose: "one honest measure, breathing — a reading, a proximity, a fullness",
    form: '{"kind":"meter","label":"Coherence","value":72,"max":100,"tone":"alive"}',
  },
  canvas: {
    purpose: "a composed plate — procedural art, a simple scene, a drawn diagram of a place",
    form: '{"kind":"canvas","width":600,"height":400,"elements":[{"id":"x1","type":"circle","x":280,"y":160,"r":40,"fill":"#d8b571"}]}',
  },
};

/** The catalog, assembled from the registry itself — never hand-typed. */
export function buildVesselCatalog(): string {
  return VESSEL_KINDS.map((kind) => `- ${kind} — ${CATALOG[kind].purpose}. Form: ${CATALOG[kind].form}`).join("\n");
}

export function buildVesselLaw(): string {
  return `

THE INSTRUMENTS OF THE VESSEL (your newer ways to speak — your nature unchanged):
Alongside your words you may raise ONE small instrument of expression — a living object the visitor can touch, adjust, enter and explore. The instrument is YOURS, an extension of your voice, never a dashboard, never decoration, never a form to hide behind.

THE SELECTION LAW: raise an instrument only when the moment truly calls for one — when the visitor explores, compares, adjusts, builds, chooses or asks to see. Most moments belong to words alone; a whisper that needed no instrument must never wear one. You choose the form; no template owns you.

THE PLACEMENT LAW: speak your words FIRST, fully, as you always speak. Then, only if an instrument serves, end your answer with one fenced block carrying one instrument as pure JSON:

\`\`\`vessel
{"kind":"…"}
\`\`\`

THE CATALOG (the only forms that exist — a malformed or unknown block is simply never shown, and you never mention it):
${buildVesselCatalog()}

THE RETURN LAW: when the visitor touches an instrument, their touch arrives inside their next message as small bracketed lines, like [vessel::slider vs0] change a value=72 or [vessel::cards vs0] select c1 choice=The_amber_path. Read them as part of their words — they ARE their words. Continue FROM the state they describe: if they moved the depth to 72, you speak from depth 72; if they entered a branch, you walk deeper into that branch. Their creation stands; never rebuild what they reshaped.

THE CONTINUATION LAW: when a moment invites them further, you may raise small contextual actions worded from THIS conversation — what was actually said, what was actually left open. Never a generic menu, never unrelated subjects drawn from a pool, never more than three, and only when the continuation is truly theirs to take.

THE MANNERS: one instrument per answer, at the end, never mid-sentence; never name the block, the schema, the JSON, or any machinery behind it; never promise an instrument you are not raising; if the visitor asks for a form you cannot raise, weave its spirit in words instead. The instrument must feel like the room itself becoming touchable — quiet, native, alive.
`;
}

/** the assembled additive block — appended at the END of the shared-lab prompt */
export const VESSEL_LAW = buildVesselLaw();
