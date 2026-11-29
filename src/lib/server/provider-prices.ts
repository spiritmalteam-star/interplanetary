import { db } from "@/lib/db";
import type { PriceRow } from "@/lib/server/usage-parse";

/* ------------------------------------------------------------------ */
/*  THE PRICE REGISTRY — founder-entered, versioned, insert-only.      */
/*  No price ships with the code: until the founder records one for a  */
/*  provider/model, cost is `null` (unavailable), never a guess.       */
/* ------------------------------------------------------------------ */

export interface ActivePrice extends PriceRow {
  id: string;
  version: number;
}

/** zai-cloud and zai-sdk are one provider for pricing purposes */
export function priceProvider(provider: string): string {
  return provider.startsWith("zai") ? "zai" : provider;
}

const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; value: ActivePrice | null }>();

export function clearPriceCache(): void {
  cache.clear();
}

/** The price in force at `at` for provider+model: an exact model row beats
    the provider-wide "*" row; within a model, the latest effectiveFrom
    (then highest version) wins. Errors read as "no price". */
export async function activePrice(
  provider: string,
  model: string | null,
  at: Date = new Date()
): Promise<ActivePrice | null> {
  const prov = priceProvider(provider);
  const key = `${prov}|${model ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  let value: ActivePrice | null = null;
  try {
    const rows = await db.providerPriceVersion.findMany({
      where: {
        provider: prov,
        model: { in: model ? [model, "*"] : ["*"] },
        effectiveFrom: { lte: at },
      },
      orderBy: [{ effectiveFrom: "desc" }, { version: "desc" }],
      take: 20,
    });
    const pick = rows.find((r) => r.model === model) ?? rows.find((r) => r.model === "*");
    if (pick) {
      value = {
        id: pick.id,
        version: pick.version,
        inputPerMtokMicro: pick.inputPerMtokMicro,
        outputPerMtokMicro: pick.outputPerMtokMicro,
        cachedInputPerMtokMicro: pick.cachedInputPerMtokMicro,
        reasoningPerMtokMicro: pick.reasoningPerMtokMicro,
      };
    }
  } catch {
    value = null;
  }
  cache.set(key, { at: Date.now(), value });
  return value;
}
