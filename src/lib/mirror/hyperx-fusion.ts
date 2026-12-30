/* HYPERX FUSION (first built 2026-11-06, back in the hall 2026-12-30) — nine lenses; the visitor joins two to four and HyperX answers
   with ONE revelation born where they cross. The one table for the button, the hall's route and the older transmission route. */

export interface FusionLens {
  id: string;
  name: string;
  /** what the visitor reads under the name */
  hint: string;
  /** what HyperX is told the lens means */
  law: string;
  color: string;
}

export const FUSION_MIN = 2;
/** more than four thins into a survey */
export const FUSION_MAX = 4;

export const FUSION_LENSES: readonly FusionLens[] = [
  { id: "metaphysica", name: "Metaphysica", hint: "The laws beneath reality", law: "the laws beneath reality — being, causation, emergence", color: "#a78bfa" },
  { id: "proteinics", name: "Proteinics", hint: "Living matter & bio-architecture", law: "living matter and bio-architecture — proteins, folding, molecular machines", color: "#4ade80" },
  { id: "mineralis", name: "Mineralis", hint: "Crystals, minerals & geo-memory", law: "crystals, minerals and geo-memory — lattice, symmetry, deep time", color: "#fbbf24" },
  { id: "digitronica", name: "Digitronica", hint: "Code, computation & digital minds", law: "code, computation and digital minds — information, algorithms, machine intelligence", color: "#22d3ee" },
  { id: "quantara", name: "Quantara", hint: "Quantum fields & particles", law: "quantum fields and particles — superposition, entanglement, measurement", color: "#818cf8" },
  { id: "cosmara", name: "Cosmara", hint: "Cosmology & the deep sky", law: "cosmology and the deep sky — origins, structure, the fate of worlds", color: "#f472b6" },
  { id: "neurofutura", name: "Neurofutura", hint: "Mind, brain & cognition", law: "mind, brain and cognition — neurons, memory, consciousness studies", color: "#e879f9" },
  { id: "genomica", name: "Genomica", hint: "DNA & the code of life", law: "DNA and the code of life — genes, expression, heredity", color: "#34d399" },
  { id: "energetica", name: "Energetica", hint: "Energy, fields & power", law: "energy, fields and power — work, conversion, the grids of civilization", color: "#fb923c" },
];

const byId = new Map(FUSION_LENSES.map((l) => [l.id, l]));

/** two to four known lenses, no repeats; anything else is plain HyperX (undefined) */
export function cleanFusion(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const ids = [...new Set(raw.filter((x): x is string => typeof x === "string" && byId.has(x)))].slice(0, FUSION_MAX);
  return ids.length >= FUSION_MIN ? ids : undefined;
}

/** one lens touched: joined, or let go; a fifth is not taken */
export function toggleLens(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  return ids.length < FUSION_MAX ? [...ids, id] : ids;
}

/** "Quantara × Mineralis" */
export const fusionLabel = (ids: readonly string[]): string => ids.map((id) => byId.get(id)?.name ?? id).join(" × ");

/** the original fusion law; it rides on the visitor's ask, where HyperX keeps it */
export function fusionLaw(ids: readonly string[]): string {
  const lenses = ids.map((id) => byId.get(id)).filter((l) => !!l).map((l) => `${l.name} (${l.law})`).join(" × ");
  return `FUSION MODE (AUTHORITATIVE — shapes THIS revelation): the visitor has armed the fusion of ${lenses}. This is NOT one answer per lens and NEVER a survey or a rotation through the categories: it is ONE single revelation braided from these lenses TOGETHER, laid in beautifully structured flowing prose. Every one of the nine movements draws from ALL the fused lenses at once — the unseen observation already looks through each lens, the established ground already carries each lens's strongest evidence, the mirrored seeing already speaks each lens's tongue. The central proposal must be born AT THE CROSSING POINT of the lenses — a truth none of the lenses would reach alone; name that crossing honestly and make the wow of it land in the opening movement. The illumination path names the breakthrough experiments, worked examples and achievement paths this exact fusion makes reachable, step by step. The horizon names what a civilisation builds with the fused truth. Never list the lenses mechanically and never write their names as section markers — the braiding itself shows them; the only permitted mention is one natural sentence where the crossing is named. The closing crystals stay NINE lines, one per movement — a crystal may braid the lenses.`;
}
