import { createHash } from "node:crypto";

/* THE HOUSE'S OWN VISIT COUNT — pure rules. A visitor is a one-way code that changes every day: the address and browser are never
   stored, and the same person cannot be followed from one day to the next. */

export function visitCode(secret: string, day: string, ip: string, agent: string): string {
  return createHash("sha256").update(`${secret}|${day}|${ip}|${agent}`).digest("base64url").slice(0, 24);
}

export function looksLikeBot(agent: string): boolean {
  return !agent || /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|facebookexternalhit/i.test(agent);
}

/** the last n days, oldest first, as YYYY-MM-DD */
export function lastDays(n: number, today: string): string[] {
  const base = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(base - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** the country Vercel reads from the network, as two letters; "??" when it is not known */
export function countryCode(header: string | null | undefined): string {
  const c = (header ?? "").toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "??";
}

/** accounts that are people: not guest passages, not the bypass's test wanderers */
export const REAL_ACCOUNTS = {
  NOT: [{ email: { startsWith: "anon:" } }, { email: { endsWith: "@wanderer.reflectme.local" } }],
};
