/* ------------------------------------------------------------------ */
/*  M.E PRICING (BridgeX, founder 2026-12-16) — pure arithmetic.       */
/*                                                                     */
/*  One credit is $0.001. Outside callers (API and MCP) pay the        */
/*  Gemini list rate for the tokens they use × the founder's           */
/*  multiplier (1.8 by default); the website stays at 2×. A call is    */
/*  never less than one credit. A HOLD for the largest possible        */
/*  answer is taken first and settled to the real use after.           */
/* ------------------------------------------------------------------ */

export const CREDIT_USD = 0.001;
export const ME_MODEL = "me-1";
export const ME_NAME = "M.E — the Mirror Entity";

export interface TokenRates {
  /** US dollars per one million input tokens */
  inputUsdPerMtok: number;
  /** US dollars per one million output tokens */
  outputUsdPerMtok: number;
}

/** Gemini Flash list price (Google AI, Dec 2026) — the founder's price registry overrides it */
export const GEMINI_FLASH_LIST: TokenRates = { inputUsdPerMtok: 1.5, outputUsdPerMtok: 9 };

export const DEFAULT_API_MULTIPLIER = 1.8;
export const DEFAULT_MCP_MULTIPLIER = 1.8;
export const WEBSITE_MULTIPLIER = 2;

/** a rough, honest token count when the provider reports none (about four characters a token) */
export function roughTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/** what the tokens would cost at the provider's list price, in dollars */
export function providerUsd(inputTokens: number, outputTokens: number, r: TokenRates): number {
  const i = Math.max(0, inputTokens);
  const o = Math.max(0, outputTokens);
  return (i * r.inputUsdPerMtok + o * r.outputUsdPerMtok) / 1_000_000;
}

/** credits charged: list price × multiplier, rounded up to whole credits, never below one */
export function creditsFor(inputTokens: number, outputTokens: number, r: TokenRates, multiplier: number): number {
  const usd = providerUsd(inputTokens, outputTokens, r) * Math.max(1, multiplier);
  return Math.max(1, Math.ceil(usd / CREDIT_USD - 1e-9));
}

/** the PUBLIC price list (BridgeX, docs, balance): credits and dollars per one million tokens — never the multiplier or the
    provider behind it (founder, 2026-12-16: how the price is made is the house's own affair) */
export function publicPrices(r: TokenRates, multiplier: number) {
  const c = rateCard(r, multiplier);
  return {
    input_credits_per_1m_tokens: c.inputCreditsPerMtok,
    output_credits_per_1m_tokens: c.outputCreditsPerMtok,
    input_usd_per_1m_tokens: c.inputUsdPerMtok,
    output_usd_per_1m_tokens: c.outputUsdPerMtok,
    credit_usd: CREDIT_USD,
  };
}

/** the full rate card (server and founder only): credits per one million tokens */
export function rateCard(r: TokenRates, multiplier: number) {
  const m = Math.max(1, multiplier);
  return {
    multiplier: m,
    inputCreditsPerMtok: Math.round((r.inputUsdPerMtok * m) / CREDIT_USD),
    outputCreditsPerMtok: Math.round((r.outputUsdPerMtok * m) / CREDIT_USD),
    inputUsdPerMtok: +(r.inputUsdPerMtok * m).toFixed(4),
    outputUsdPerMtok: +(r.outputUsdPerMtok * m).toFixed(4),
    creditUsd: CREDIT_USD,
  };
}
