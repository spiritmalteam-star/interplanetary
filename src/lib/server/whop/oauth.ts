import type { WhopConfig } from "@/lib/server/payments/whop/config";
import { discoveryLooksRight, type Discovery } from "./oauth-core";

/* Whop's OIDC discovery and keys, read from Whop itself (never hard-coded), kept for an hour per instance. */

let cache: { at: number; url: string; d: Discovery; jwks: { keys: Record<string, unknown>[] } } | null = null;
const HOUR = 60 * 60 * 1000;

export async function whopDiscovery(c: WhopConfig, fresh = false): Promise<{ d: Discovery; jwks: { keys: Record<string, unknown>[] } } | null> {
  if (!fresh && cache && cache.url === c.discoveryUrl && Date.now() - cache.at < HOUR) return cache;
  try {
    const r = await fetch(c.discoveryUrl, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const d = (await r.json()) as Discovery;
    if (!discoveryLooksRight(d)) return null;
    const k = await fetch(d.jwks_uri, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!k.ok) return null;
    const jwks = (await k.json()) as { keys: Record<string, unknown>[] };
    if (!Array.isArray(jwks?.keys)) return null;
    cache = { at: Date.now(), url: c.discoveryUrl, d, jwks };
    return cache;
  } catch {
    return null;
  }
}

/** the founder's emergency switches (read with a short cache; a failed read keeps the env's answer) */
let sw: { at: number; v: { authOff?: boolean; checkoutOff?: boolean } | null } | null = null;
export async function whopSwitches(): Promise<{ authOff?: boolean; checkoutOff?: boolean } | null> {
  if (sw && Date.now() - sw.at < 15_000) return sw.v;
  try {
    const { db } = await import("@/lib/db");
    const row = await db.platformConfig.findUnique({ where: { key: "whop_switches" } });
    const v = (row?.value as { authOff?: boolean; checkoutOff?: boolean } | null) ?? null;
    sw = { at: Date.now(), v };
    return v;
  } catch {
    return sw?.v ?? null;
  }
}
export function forgetWhopSwitches() {
  sw = null;
}

/** the Whop doors as they stand right now: env flags + readiness, the founder's switches, and whether the tables exist (cached 60 s) */
let tablesSeen: { at: number; ok: boolean } | null = null;
export async function whopDoors(c?: import("@/lib/server/payments/whop/config").WhopConfig) {
  const { whopConfig, effectiveDoors } = await import("@/lib/server/payments/whop/config");
  const cfg = c ?? whopConfig();
  if (!tablesSeen || Date.now() - tablesSeen.at > 60_000 || !tablesSeen.ok) {
    const { whopTablesPresent } = await import("@/lib/server/payments/whop/prisma-store");
    tablesSeen = { at: Date.now(), ok: await whopTablesPresent() };
  }
  const doors = effectiveDoors(cfg, await whopSwitches(), { tables: tablesSeen.ok });
  /* payments paused by the founder: no new Whop checkout anywhere (sign-in and existing memberships go on) */
  const { paymentsPaused } = await import("@/lib/server/exchange-config");
  return { c: cfg, ...doors, checkout: doors.checkout && !(await paymentsPaused()), tables: tablesSeen.ok };
}
