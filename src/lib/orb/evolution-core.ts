/* THE VISITOR'S EVOLUTION — the pure rules (no storage, no network): the stages, how an exchange weighs, and which
   suggestions each stage offers. The device-only store lives in evolution.ts. */

/** the five stages of the walk, gentlest first */
export const STAGES = ["seed", "sprout", "bloom", "radiance", "unity"] as const;
export type Stage = (typeof STAGES)[number];
const THRESHOLDS = [0, 12, 45, 130, 320];

/** how much one exchange deepens the walk: a little for being here, more for longer questions, fuller answers and focused scopes */
export function exchangeWeight(questionLength: number, answerLength: number, scoped: boolean): number {
  const w = 1 + Math.min(questionLength / 160, 2) + Math.min(answerLength / 900, 1.5) + (scoped ? 0.5 : 0);
  return Math.round(w * 100) / 100;
}

export function stageOf(score: number): Stage {
  let i = 0;
  for (let k = 0; k < THRESHOLDS.length; k++) if (score >= THRESHOLDS[k]) i = k;
  return STAGES[i];
}

/* ------------------------- THE DNA OF THE WALK (the profile's living image) ------------------------- */

export interface Dna {
  stage: Stage;
  /** 0..1 — how far through the current stage */
  progress: number;
  /** the score still needed for the next stage (0 at the last) */
  toNext: number;
  exchanges: number;
  /** Mirrors explored (only the count of visits per Mirror, never a word) */
  explored: string[];
  /** the helix's shape: twists, base pairs per twist, the strands' glow and how many sparks circle it */
  twists: number;
  pairs: number;
  glow: number;
  sparks: number;
}

/** the visitor's DNA from their own walk: deeper walks grow a longer, brighter helix; every Mirror explored adds its colour */
export function dnaOf(walk: { score: number; exchanges: number; scopes?: Record<string, number> }): Dna {
  const stage = stageOf(walk.score);
  const i = STAGES.indexOf(stage);
  const lo = THRESHOLDS[i];
  const hi = THRESHOLDS[i + 1];
  const progress = hi === undefined ? 1 : Math.max(0, Math.min(1, (walk.score - lo) / (hi - lo)));
  const explored = Object.entries(walk.scopes ?? {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  const depth = i + progress; // 0 … 4 (+1 at the top)
  return {
    stage,
    progress,
    toNext: hi === undefined ? 0 : Math.max(0, Math.round((hi - walk.score) * 10) / 10),
    exchanges: walk.exchanges,
    explored,
    twists: 2 + Math.round(depth * 0.6),
    pairs: 6 + Math.round(depth * 0.5),
    glow: 0.35 + Math.min(1, depth / 4) * 0.65,
    sparks: Math.min(24, explored.length * 2 + Math.round(depth * 2)),
  };
}

/* ------------------------- THE SUGGESTIONS OF EACH STAGE ------------------------- */

export const STAGE_QUESTIONS: Record<Stage, string[]> = {
  seed: [
    "What is my purpose right now?",
    "What should I focus on today?",
    "Help me understand a dream I had",
    "Show me a new way to see my situation",
    "How can I find calm in a busy day?",
    "What is one small step toward who I want to be?",
  ],
  sprout: [
    "What pattern keeps returning in my life?",
    "What is my heart asking me to notice?",
    "How do I let go of what no longer serves me?",
    "What gift am I not using yet?",
    "Where does my energy leak, and how do I gather it?",
    "What would courage look like for me this week?",
  ],
  bloom: [
    "What is the lesson hidden in my current challenge?",
    "How do my relationships mirror my inner world?",
    "What old belief is ready to dissolve?",
    "Show me the next chapter my soul is writing",
    "How can I turn my wound into wisdom?",
    "What am I here to create?",
  ],
  radiance: [
    "What does my higher self see that I do not?",
    "How do I live from wholeness instead of seeking?",
    "What is the deeper meaning of this season of my life?",
    "How can my presence serve others without losing myself?",
    "What lies beyond the story I tell about myself?",
    "Reflect the essence of who I am becoming",
  ],
  unity: [
    "What is the silence beneath all my questions?",
    "How do I hold paradox with peace?",
    "Where do I end and the world begin?",
    "What would love do through me today?",
    "Show me the pattern that connects all my experiences",
    "What remains when I release every role?",
  ],
};

/** a fair shuffle seeded by a number, so a set stays stable within its window and changes with the next */
function shuffled<T>(list: T[], seed: number): T[] {
  const out = [...list];
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909);
    const j = (s >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** the questions to offer now: mostly the visitor's own stage, one or two from the stage before, one from the stage ahead
    (an invitation to grow); reshuffled with every window (the `round`) so the same words do not stand there all day */
export function questionsFor(stage: Stage, round: number, count: number): string[] {
  const i = STAGES.indexOf(stage);
  const here = shuffled(STAGE_QUESTIONS[stage], round * 7 + 1);
  const before = i > 0 ? shuffled(STAGE_QUESTIONS[STAGES[i - 1]], round * 11 + 3) : [];
  const ahead = i < STAGES.length - 1 ? shuffled(STAGE_QUESTIONS[STAGES[i + 1]], round * 13 + 5) : [];
  const mix = [...here.slice(0, Math.max(2, count - 3)), ...ahead.slice(0, 1), ...before.slice(0, 2), ...here.slice(Math.max(2, count - 3))];
  return shuffled(Array.from(new Set(mix)).slice(0, count + 2), round).slice(0, count);
}
