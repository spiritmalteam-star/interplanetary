/* SUGGESTED PROVIDER PRICES — read from the providers' published pricing (December 2026) for the founder to CONFIRM.
   Nothing here prices anything: a price counts only after the founder saves it into the price book
   (/api/admin/founder/provider-prices, insert-only, versioned). Integer micro-USD per 1,000,000 tokens ($0.60/M = 600000). */
export interface SuggestedPrice {
  provider: string;
  model: string;
  inputPerMtokMicro: number;
  outputPerMtokMicro: number;
  cachedInputPerMtokMicro: number | null;
  source: string;
  note: string;
}

export const SUGGESTED_PRICES: SuggestedPrice[] = [
  { provider: "zai", model: "glm-4.6", inputPerMtokMicro: 600_000, outputPerMtokMicro: 2_200_000, cachedInputPerMtokMicro: 110_000, source: "https://docs.z.ai/guides/overview/pricing", note: "Z.ai GLM-4.6 — the house's main writer" },
  { provider: "zai", model: "glm-4.6v", inputPerMtokMicro: 300_000, outputPerMtokMicro: 900_000, cachedInputPerMtokMicro: 50_000, source: "https://docs.z.ai/guides/overview/pricing", note: "Z.ai GLM-4.6V — vision" },
  { provider: "zai", model: "glm-4.5-flash", inputPerMtokMicro: 0, outputPerMtokMicro: 0, cachedInputPerMtokMicro: 0, source: "https://docs.z.ai/guides/overview/pricing", note: "Z.ai GLM-4.5-Flash — free" },
  { provider: "gemini", model: "gemini-3.5-flash", inputPerMtokMicro: 1_500_000, outputPerMtokMicro: 9_000_000, cachedInputPerMtokMicro: 150_000, source: "https://ai.google.dev/gemini-api/docs/pricing", note: "Gemini 3.5 Flash — the chat Mirror" },
  { provider: "gemini", model: "gemini-3.1-flash-lite", inputPerMtokMicro: 250_000, outputPerMtokMicro: 1_500_000, cachedInputPerMtokMicro: 25_000, source: "https://ai.google.dev/gemini-api/docs/pricing", note: "Gemini 3.1 Flash-Lite — quick tasks" },
];

/** the agreed new credit: 1 credit = $0.001 (1,000 micro-USD); the law: 2x the provider's cost */
export const NEW_CREDIT_MICRO_USD = 1_000;
export const PRICE_MULTIPLIER = 2;
/** today's credit, from the 100-credit pack ($10): $0.10 */
export const OLD_CREDIT_MICRO_USD = 100_000;
