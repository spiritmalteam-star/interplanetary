import type { Sql } from "./ledger.ts";

/* WHAT WAS SPENT — sums over the ledger. Three kinds of number, never mixed:
     reported   the provider's own count x its list price
     estimate   our own measure x its list price (songs, pictures, calls, sound)
     assumed    nobody knows how the call ended: the whole hold is counted
   and beside them the only confirmed cost: the bills the founder typed in. */

export interface Sum { key: string; calls: number; reported: number; estimate: number; assumed: number; running: number; total: number }
const n = (v: unknown) => Number(v ?? 0);

const BY = { provider: `"provider"`, model: `"provider" || ' · ' || "model"`, category: `"category"`, kind: `"kind"`, channel: `"channel"`, day: `"day"` } as const;
export type By = keyof typeof BY;

export async function sumsBy(db: Sql, by: By, from: string, to: string): Promise<Sum[]> {
  const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT ${BY[by]} AS "key", COUNT(*) FILTER (WHERE "status" <> 'released') AS "calls",
       SUM("costMicro") FILTER (WHERE "basis" = 'reported')::bigint AS "reported",
       SUM("costMicro") FILTER (WHERE "basis" = 'estimate')::bigint AS "estimate",
       SUM("costMicro") FILTER (WHERE "status" = 'assumed')::bigint AS "assumed",
       SUM("estimateMicro") FILTER (WHERE "status" = 'held')::bigint AS "running"
     FROM "SpendEntry" WHERE "day" >= $1::text AND "day" <= $2::text GROUP BY 1`,
    from, to
  );
  return rows
    .map((r) => ({ key: String(r.key), calls: n(r.calls), reported: n(r.reported), estimate: n(r.estimate), assumed: n(r.assumed), running: n(r.running), total: n(r.reported) + n(r.estimate) + n(r.assumed) }))
    .sort((a, b) => b.total - a.total || b.calls - a.calls);
}

/** per person, without saying who */
export async function perPerson(db: Sql, from: string, to: string): Promise<{ people: number; average: number; most: number }> {
  const [r] = await db.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT COUNT(*) AS "people", COALESCE(AVG("m"),0)::bigint AS "average", COALESCE(MAX("m"),0)::bigint AS "most" FROM
       (SELECT SUM("costMicro") AS "m" FROM "SpendEntry" WHERE "day" >= $1::text AND "day" <= $2::text AND "userId" IS NOT NULL AND "costMicro" IS NOT NULL GROUP BY "userId") p`,
    from, to
  );
  return { people: n(r?.people), average: n(r?.average), most: n(r?.most) };
}

/** a bill beside what the ledger counted for the same provider and the same days */
export async function billsBeside(db: Sql): Promise<{ id: string; provider: string; from: string; to: string; bill: number; counted: number; note: string | null }[]> {
  const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT b."id", b."provider", b."periodStart", b."periodEnd", b."amountMicro", b."note",
       (SELECT COALESCE(SUM(e."costMicro"),0)::bigint FROM "SpendEntry" e WHERE e."provider" = b."provider" AND e."day" >= b."periodStart" AND e."day" <= b."periodEnd") AS "counted"
     FROM "ProviderBill" b ORDER BY b."periodEnd" DESC, b."createdAt" DESC LIMIT 24`
  );
  return rows.map((r) => ({ id: String(r.id), provider: String(r.provider), from: String(r.periodStart), to: String(r.periodEnd), bill: n(r.amountMicro), counted: n(r.counted), note: r.note ? String(r.note) : null }));
}
