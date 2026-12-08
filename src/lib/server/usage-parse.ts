/* ------------------------------------------------------------------ */
/*  USAGE PARSING — pure. Reads the token counts a provider REPORTS    */
/*  (OpenAI-shaped `usage`) and nothing else. A missing number stays   */
/*  null: it is never zero-filled and never invented.                  */
/* ------------------------------------------------------------------ */

export interface ParsedUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  reasoningTokens: number | null;
}

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;

/** Returns null unless the object carries at least input or output tokens. */
export function parseProviderUsage(raw: unknown): ParsedUsage | null {
  if (!raw || typeof raw !== "object") return null;
  const u = raw as {
    prompt_tokens?: unknown;
    completion_tokens?: unknown;
    input_tokens?: unknown;
    output_tokens?: unknown;
    prompt_tokens_details?: { cached_tokens?: unknown } | null;
    completion_tokens_details?: { reasoning_tokens?: unknown } | null;
  };
  const inputTokens = num(u.prompt_tokens) ?? num(u.input_tokens);
  const outputTokens = num(u.completion_tokens) ?? num(u.output_tokens);
  if (inputTokens === null && outputTokens === null) return null;
  return {
    inputTokens,
    outputTokens,
    cachedTokens: num(u.prompt_tokens_details?.cached_tokens),
    reasoningTokens: num(u.completion_tokens_details?.reasoning_tokens),
  };
}

/** Scan one SSE `data:` line for a usage object (final chunk of a stream). */
export function usageFromSseLine(line: string): ParsedUsage | null {
  const t = line.trim();
  if (!t.startsWith("data:")) return null;
  const payload = t.slice(5).trim();
  if (!payload || payload === "[DONE]" || !payload.includes("usage")) return null;
  try {
    return parseProviderUsage((JSON.parse(payload) as { usage?: unknown }).usage);
  } catch {
    return null;
  }
}

/** Cost in micro-USD from integer token counts and per-million prices
    (micro-USD per 1M tokens). Cached/reasoning prices are optional: a
    token class without its own price is priced at the base rate of its
    side (cached → input, reasoning → output) and only if it is inside
    the reported totals (providers count them within prompt/completion). */
export interface PriceRow {
  inputPerMtokMicro: number;
  outputPerMtokMicro: number;
  cachedInputPerMtokMicro?: number | null;
  reasoningPerMtokMicro?: number | null;
}

export function costMicro(u: ParsedUsage, p: PriceRow): number | null {
  if (u.inputTokens === null && u.outputTokens === null) return null;
  const input = u.inputTokens ?? 0;
  const output = u.outputTokens ?? 0;
  const cached = Math.min(u.cachedTokens ?? 0, input);
  const reasoning = Math.min(u.reasoningTokens ?? 0, output);
  const cachedRate = p.cachedInputPerMtokMicro ?? p.inputPerMtokMicro;
  const reasoningRate = p.reasoningPerMtokMicro ?? p.outputPerMtokMicro;
  const total =
    ((input - cached) * p.inputPerMtokMicro +
      cached * cachedRate +
      (output - reasoning) * p.outputPerMtokMicro +
      reasoning * reasoningRate) /
    1_000_000;
  return Math.round(total);
}
