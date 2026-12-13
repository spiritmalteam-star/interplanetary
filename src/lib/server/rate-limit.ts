import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

/* ------------------------------------------------------------------ */
/*  THE FLOOD-GATES — a gentle but firm rate limiter.                  */
/*                                                                     */
/*  A sliding-window counter, keyed by a bucket name and an identity   */
/*  (IP for the doors, user id / api key for the worlds). Configured   */
/*  per endpoint; the plan can raise a visitor's allowance.            */
/*                                                                     */
/*  Two layers (founder, 2026-12-13): this warm-instance map turns a   */
/*  burst away at once, and rateLimitShared() adds one counter in the  */
/*  database that every server shares, so spreading requests across    */
/*  servers no longer multiplies the allowance.                         */
/* ------------------------------------------------------------------ */

export interface RateLimitRule {
  /** allowed requests inside the window */
  limit: number;
  /** window length in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

const buckets = new Map<string, number[]>();

function sweep(now: number): void {
  /* keep the map light — drop dead windows when the map grows */
  if (buckets.size < 5000) return;
  for (const [key, hits] of buckets) {
    const alive = hits.filter((t) => t > now);
    if (alive.length === 0) buckets.delete(key);
    else buckets.set(key, alive);
  }
}

export function rateLimit(
  key: string,
  rule: RateLimitRule
): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const hits = (buckets.get(key) ?? []).filter((t) => t > now - rule.windowMs);
  if (hits.length >= rule.limit) {
    const oldest = hits[0] ?? now;
    return {
      ok: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((oldest + rule.windowMs - now) / 1000)),
    };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { ok: true, remaining: rule.limit - hits.length, retryAfterSec: 0 };
}

/** Best-effort client IP (Vercel sets x-forwarded-for; fall back through
    the usual proxies, then to a stable local placeholder). */
export function requestIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 60);
  return (
    req.headers.get("x-real-ip")?.slice(0, 60) ??
    req.headers.get("cf-connecting-ip")?.slice(0, 60) ??
    "0.0.0.0"
  );
}

/** Named flood-gates for the laboratory's doors. */
export const GATES: Record<string, RateLimitRule> = {
  /* the passages: 12 tries per 15 minutes per IP */
  auth: { limit: 12, windowMs: 15 * 60 * 1000 },
  /* password requests: 5 per hour per IP */
  password: { limit: 5, windowMs: 60 * 60 * 1000 },
  /* the worlds: 60 operations per minute per visitor */
  ai: { limit: 60, windowMs: 60 * 1000 },
  /* the public API: 30 calls per minute per key */
  api: { limit: 30, windowMs: 60 * 1000 },
  /* dashboard reads: 120 per minute */
  account: { limit: 120, windowMs: 60 * 1000 },
};

/* ------------------------------------------------------------------ */
/*  THE SHARED GATE — one count for every server.                       */
/*  Fixed windows in the database (RateBucket), raised atomically with  */
/*  INSERT … ON CONFLICT … RETURNING. Identities are hashed. If the     */
/*  database cannot answer, the instance gate above still stands (the   */
/*  door never locks honest visitors out because a counter failed).     */
/* ------------------------------------------------------------------ */

let sweptAt = 0;

export function sharedBucketId(key: string, rule: RateLimitRule, now = Date.now()): { id: string; windowEnd: number } {
  const n = Math.floor(now / rule.windowMs);
  const id = createHash("sha256").update(`${key}|${rule.windowMs}|${n}`).digest("hex").slice(0, 40);
  return { id, windowEnd: (n + 1) * rule.windowMs };
}

export async function rateLimitShared(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const local = rateLimit(key, rule);
  if (!local.ok) return local;
  const now = Date.now();
  const { id, windowEnd } = sharedBucketId(key, rule, now);
  try {
    const { db } = await import("@/lib/db");
    const rows = (await db.$queryRawUnsafe(
      `INSERT INTO "RateBucket" ("id", "count", "expiresAt") VALUES ($1, 1, $2) ON CONFLICT ("id") DO UPDATE SET "count" = "RateBucket"."count" + 1 RETURNING "count"`,
      id,
      new Date(windowEnd)
    )) as { count: number | bigint }[];
    const count = Number(rows?.[0]?.count ?? 1);
    if (now - sweptAt > 10 * 60 * 1000) {
      sweptAt = now;
      void db.$executeRawUnsafe(`DELETE FROM "RateBucket" WHERE "expiresAt" < $1`, new Date(now - 60 * 60 * 1000)).catch(() => {});
    }
    if (count > rule.limit) return { ok: false, remaining: 0, retryAfterSec: Math.max(1, Math.ceil((windowEnd - now) / 1000)) };
    return { ok: true, remaining: Math.min(local.remaining, rule.limit - count), retryAfterSec: 0 };
  } catch (e) {
    console.error("[rate-limit] shared counter unavailable:", e instanceof Error ? e.message.slice(0, 120) : e);
    return local;
  }
}
