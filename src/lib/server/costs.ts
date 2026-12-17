/* ------------------------------------------------------------------ */
/*  THE WEIGHING STONES — what each operation costs, in credits.       */
/*                                                                     */
/*  The SERVER decides the cost of everything. No client ever sends    */
/*  an amount, a price or a plan — the browser may ask, but the        */
/*  ledger here decides. Costs are env-tunable (COST_<OP>).            */
/* ------------------------------------------------------------------ */

function cost(name: string, fallback: number): number {
  const raw = process.env[`COST_${name.toUpperCase()}`];
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export const COSTS: Record<string, number> = {
  chat: cost("chat", 5),
  transmission: cost("transmission", 20),
  /* AKASHIC IS FREE KNOWLEDGE — never a credit deducted (the founder's
     decree); its fair-use allowance and budgets live in akashic-policy */
  akashic: 0,
  akashic_chat: 0,
  dream_book: cost("dream_book", 40),
  manifest: cost("manifest", 15),
  mirror_os: cost("mirror_os", 15),
  /* one message to a mini Mirror (the chamber orb's focused scopes) — kept light, like a chat line */
  mirror_scope: cost("mirror_scope", 5),
  orb_cables: cost("orb_cables", 1),
  /* the learning tree: one touched question answered inside the branches, with three new questions grown from the answer */
  orb_grow: cost("orb_grow", 4),
  orb_branches: cost("orb_branches", 2), // the branches board: three continuations of the topic in this scope // the lines around the Orb: an idea, new paths, a guiding scope
  artx: cost("artx", 15),
  forge: cost("forge", 25),
  branch_creation: cost("branch_creation", 20),
  poem: cost("poem", 15),
  account_settings: cost("account_settings", 0),
  invent_tool: cost("invent_tool", 15),
  remedy: cost("remedy", 15),
  visualize: cost("visualize", 30),
  image: cost("image", 150), // painted inside chat & friends (charged extra)
  light_codes: cost("light_codes", 20),
  illustrate: cost("illustrate", 0), // charged in the wallet alone (ILLUSTRATE) — never twice
  particlex: cost("particlex", 20),
  evolve_med: cost("evolve_med", 20),
  communion: cost("communion", 20),
  /* a civilization of the Codex answering one message — the founder
     tunes it from the vault (COST_CODEX_CHAT); the ledger deducts only
     while CREDITS_ENFORCED, so under the free law it is only witnessed */
  codex_chat: cost("codex_chat", 1),
  tts: cost("tts", 10),
  asr: cost("asr", 10),
  parse_doc: cost("parse_doc", 5),
  pdf: cost("pdf", 10),
  v1_chat: cost("v1_chat", 10),
  v1_channel: cost("v1_channel", 15),
  v1_image: cost("v1_image", 120),
  suggestion_bud: cost("suggestion_bud", 2),
  /* listing or resuming one's own processes is bookkeeping, never a priced act (an unnamed door would weigh the default 10) */
  "processes-list": 0,
  "processes-resume": 0,
};

export function costOf(operation: string): number {
  return COSTS[operation] ?? 10;
}
