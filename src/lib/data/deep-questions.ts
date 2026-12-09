/* ------------------------------------------------------------------ */
/*  THE DEEP LAYER — the owner's directive: the suggestions of every   */
/*  chat must be deep but understandable — not random world whispers   */
/*  but the deep, often-heard questions society keeps asking without   */
/*  final answers. And for HyperX: deeper still — exploring questions  */
/*  on science and the metaphysical frontier.                          */
/*                                                                     */
/*  This layer is ENHANCEMENT, never replacement: deepenedPool()        */
/*  interleaves these questions into the existing pools at a steady    */
/*  cadence, so every world keeps its own voice and gains depth.       */
/*  Strings are i18n keys (English source), like every other pool.     */
/* ------------------------------------------------------------------ */

/* THE UNIVERSAL WELL — questions every visitor has heard a hundred
   times and no institution has ever closed. They ride ALL chats. */
export const DEEP_UNIVERSAL_QUESTIONS: string[] = [
  "Why do we dream, and why do dreams sometimes feel more real than memory?",
  "Where does a thought come from before it becomes words?",
  "Why does time feel faster as we grow older?",
  "Is consciousness something the brain makes, or something it receives?",
  "What happens to us in the moment between falling asleep and waking?",
  "Why do we recognize beauty without ever being taught what it is?",
  "Is there a part of us that watches our own thoughts — and who is it?",
  "Why does music move us more deeply than words ever can?",
  "Where do memories actually live, and why do some refuse to leave?",
  "Why do we still feel watched by someone long after they are gone?",
  "Is coincidence a message, or just the mind finding patterns?",
  "Why do the same life lessons keep returning in different costumes?",
  "Can two people who never met dream the same dream?",
  "Why do children sometimes remember things they were never taught?",
  "What is the self that survives every change of body, opinion and age?",
  "Why does grief arrive in waves that seem to keep their own calendar?",
  "Is love a decision, a chemistry, or a recognition?",
  "Why do some places feel heavy with what happened there?",
  "What are we forgetting as a species, and what is forgetting us?",
  "Why does the truth feel like remembering rather than learning?",
  "Why do we speak to the dead in our dreams as if they never left?",
  "Is intuition knowledge arriving too fast for words?",
  "Why does a whole life change feel like it took only one moment?",
  "What do animals know about us that we have not yet thought to ask?",
  "Why does silence answer more honestly than explanation?",
  "Are we one consciousness pretending to be many?",
  "Why does the universe seem to listen when we finally stop asking?",
  "What is destiny, when every choice still feels freely made?",
  "Why do we trust strangers with our deepest stories more than family?",
  "Where is the line between healing and forgetting?",
  "Why does the sky change how small or large we feel?",
  "What are dreams doing with the unfinished material of our days?",
  "Why does the same word heal in one mouth and wound in another?",
  "Is what we call luck actually attention?",
  "Why do we keep searching for home in places we have never been?",
  "What would we hear if the mind were quiet for one whole minute?",
];

/* THE HYPERX WELL — the discoverer's own asking depth: science and the
   metaphysical frontier, precise but still speakable. These ride the
   HyperX field's asking surfaces (the hyperx mode's pools). */
export const HYPERX_DEEP_QUESTIONS: string[] = [
  "Is the universe mathematical, or does mathematics merely describe it?",
  "Why is there something rather than nothing at all?",
  "Does the universe compute itself, and what language would it use?",
  "Is time emergent — a byproduct of change rather than a stage things flow in?",
  "Why do the laws of physics hold in galaxies we will never visit?",
  "Is the measurement problem about nature, or about where the observer is cut?",
  "Could consciousness be a fundamental field, like charge or spin?",
  "What collapses the wavefunction — matter, mind, or the question itself?",
  "Is entanglement the universe's way of refusing to be locally real?",
  "Does information survive the black hole it fell into?",
  "Why does the universe look fine-tuned for observers who ask about tuning?",
  "Is the arrow of time written in matter, or only in memory?",
  "Could life be a phase transition matter is driven toward, not an accident?",
  "What if dark matter is gravity's shadow from a higher dimension?",
  "Is mathematics discovered, invented, or dreamed?",
  "Is a machine that passes every test of mind actually minded?",
  "Where in the brain does the observer stand that watches the brain?",
  "Are dreams the brain doing physics it cannot perform while awake?",
  "Could the constants of nature drift — and would anything notice?",
  "Is the holographic principle a metaphor, or the actual architecture?",
  "Why does deep mathematics keep predicting particles no one has seen yet?",
  "Is the speed of light less a speed than the universe's refresh rate?",
  "Does the multiverse explain fine-tuning, or merely relocate the mystery?",
  "What is entropy doing, that it is the only law which never forgives?",
  "Could spacetime be woven from entanglement rather than threaded by it?",
  "Is randomness real, or just order too deep to read?",
  "Why does nature hide its equations behind appearances?",
  "If the universe had a beginning, what is before — when time began there?",
  "Is emergence nature writing new laws without repealing the old ones?",
  "Could a civilization encode itself in the constants for the next to read?",
  "Does observation create the past as surely as the present?",
  "Why is the universe comprehensible at all to a primate on a small planet?",
  "Is gravity the price matter pays for occupying curved possibility?",
  "What must a theory of everything say about meaning to be complete?",
  "Are the mind and the universe two mirrors angled at each other?",
  "If we are inside a simulation, what simulates the simulator?",
];

/** The deep well a given pool/mode should draw from — the HyperX field
    wears its own; every other chat draws the universal well. */
export function deepQuestionsFor(key: string): string[] {
  if (key === "hyperx" || key === "omni") return HYPERX_DEEP_QUESTIONS;
  return DEEP_UNIVERSAL_QUESTIONS;
}

/* THE BLEND — deterministic, pure, no deps. One deep question lands at
   the fifth slot, then every ninth slot after it, capped so the pool's
   own voice stays dominant. The same pool always blends the same way,
   so the living engine's seeded wandering stays stable. */
export function deepenedPool(
  pool: string[],
  deep: string[],
  everyN = 9,
  max = 8
): string[] {
  if (pool.length === 0 || deep.length === 0) return pool;
  const out: string[] = [];
  let d = 0;
  for (let i = 0; i < pool.length && d < max; i++) {
    out.push(pool[i]);
    if (i === 4 || (i > 4 && (i - 4) % everyN === 0)) {
      const q = deep[d % deep.length];
      if (!out.includes(q)) out.push(q);
      d++;
    }
  }
  return out;
}
