import { db } from "@/lib/db";

/* THE FOUNDER'S EXCHANGE SETTINGS (founder, 2026-12-13) — one place for the rules every door obeys: daily free allowances, which
   categories guests may enter, which categories are paid only, voice for members, the external API, the pricing multipliers and the
   daily provider budget. Kept in PlatformConfig ("exchange"); read with a short cache so every request sees the founder's latest word.
   Defaults are the founder's own configuration. */

import { cleanExchange, EXCHANGE_DEFAULTS, type ExchangeConfig } from "./exchange-rules";
export { cleanExchange, EXCHANGE_DEFAULTS, type ExchangeConfig };

const KEY = "exchange";

let cache: { at: number; value: ExchangeConfig } | null = null;

export async function getExchangeConfig(): Promise<ExchangeConfig> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  try {
    const row = await db.platformConfig.findUnique({ where: { key: KEY } });
    const value = cleanExchange(row?.value ?? {});
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return cache?.value ?? EXCHANGE_DEFAULTS;
  }
}

/** may no new money be taken right now? A failed read answers with the default: paused */
export async function paymentsPaused(): Promise<boolean> {
  return (await getExchangeConfig()).paymentsPaused;
}
export const PAYMENTS_PAUSED_CODE = "payments_paused";
export const PAYMENTS_PAUSED_MESSAGE = "Payments are paused for now. Everything is open and free while you are signed in.";

export async function saveExchangeConfig(raw: unknown, by: string): Promise<ExchangeConfig> {
  const value = cleanExchange(raw);
  await db.platformConfig.upsert({ where: { key: KEY }, create: { key: KEY, value, updatedBy: by }, update: { value, updatedBy: by } });
  cache = { at: Date.now(), value };
  return value;
}
