import { randomUUID } from "node:crypto";
import { SPEND_KINDS, type SpendKind, type Units } from "./prices.ts";

/* ------------------------------------------------------------------ */
/*  THE SPENDING LEDGER — what the house pays its providers.           */
/*                                                                     */
/*  hold  →  settled   the cost is known                               */
/*        →  released  the provider refused: nothing was bought        */
/*        →  assumed   nobody knows how it ended: the whole hold counts */
/*                                                                     */
/*  THE LIMIT IS KEPT BY THE DATABASE, not by this code: taking a hold */
/*  is ONE statement that locks the day's row, checks the limit and    */
/*  writes the entry. Any number of servers asking at the same moment  */
/*  queue on that row, so together they can never pass the limit.      */
/*                                                                     */
/*  This is not the customers' ledger: no credit or balance is here.   */
/*  Postgres only. The database is a parameter, so tests use a real one.*/
/* ------------------------------------------------------------------ */

export interface Sql { $queryRawUnsafe<T = unknown>(sql: string, ...values: unknown[]): Promise<T> }

export type Basis = "reported" | "estimate" | "assumed";
export type Channel = "web" | "api" | "mcp";

export interface HoldAsk {
  day: string;
  kind: SpendKind;
  provider: string;
  model: string;
  operation: string;
  category: string;
  channel: Channel;
  userId?: string | null;
  requestId?: string | null;
  estimateMicro: number;
  /** when nobody has closed it by then, the whole hold counts as spent */
  ttlMs: number;
}
/** micro-USD; null = no limit of its own */
export interface Limits { totalMicro: number; kinds: Partial<Record<SpendKind, number | null>>; externalMicro: number | null }
export interface DayRow { day: string; committed: number; held: number; external: number; refused: number; kinds: Record<SpendKind, number> }
export type HoldResult = { ok: true; id: string } | { ok: false; reason: "total" | SpendKind | "external" };

const COL: Record<SpendKind, string> = { text: "textMicro", image: "imageMicro", music: "musicMicro", asr: "asrMicro", tts: "ttsMicro", live: "liveMicro" };
const NOW = "timezone('utc', now())";
const HUGE = BigInt("9000000000000000000");
const big = (v: number) => BigInt(Math.max(0, Math.round(v)));
const cut = (s: string | null | undefined, m: number) => (s ? s.slice(0, m) : null);

export function createSpendLedger(db: Sql) {
  /** Takes a hold, or says which limit stands in the way. `finishing` = the last words of an answer already being given: written down, never refused. */
  async function hold(a: HoldAsk, limits: Limits, finishing = false): Promise<HoldResult> {
    const amount = big(a.estimateMicro);
    const external = a.channel !== "web";
    const total = finishing ? HUGE : big(limits.totalMicro);
    const kindLimit = finishing || limits.kinds[a.kind] == null ? HUGE : big(limits.kinds[a.kind]!);
    const extLimit = finishing || !external || limits.externalMicro == null ? HUGE : big(limits.externalMicro);
    const id = randomUUID();
    const col = COL[a.kind];
    /* the day's row must exist first, so that the check below always meets a row it can lock */
    if (amount <= total && amount <= kindLimit && amount <= extLimit) {
      const sql = `
        WITH day AS (
          INSERT INTO "SpendDay" AS d ("day","committedMicro","heldMicro","${col}","externalMicro","updatedAt")
          VALUES ($1::text, $2::bigint, $2::bigint, $2::bigint, $3::bigint, ${NOW})
          ON CONFLICT ("day") DO UPDATE SET
            "committedMicro" = d."committedMicro" + $2::bigint,
            "heldMicro" = d."heldMicro" + $2::bigint,
            "${col}" = d."${col}" + $2::bigint,
            "externalMicro" = d."externalMicro" + $3::bigint,
            "updatedAt" = ${NOW}
          WHERE d."committedMicro" + $2::bigint <= $4::bigint
            AND d."${col}" + $2::bigint <= $5::bigint
            AND d."externalMicro" + $3::bigint <= $6::bigint
          RETURNING d."day"
        )
        INSERT INTO "SpendEntry" ("id","day","kind","provider","model","operation","category","channel","userId","requestId","status","estimateMicro","createdAt","expiresAt")
        SELECT $7::text, day."day", $8::text, $9::text, $10::text, $11::text, $12::text, $13::text, $14::text, $15::text, 'held', $2::bigint, ${NOW}, ${NOW} + ($16::bigint * interval '1 millisecond')
        FROM day RETURNING "id"`;
      const rows = await db.$queryRawUnsafe<{ id: string }[]>(
        sql, a.day, amount, external ? amount : BigInt(0), total, kindLimit, extLimit, id, a.kind, cut(a.provider, 40), cut(a.model, 80), cut(a.operation, 60), cut(a.category, 40), a.channel, cut(a.userId, 80), cut(a.requestId, 64), big(a.ttlMs)
      );
      if (rows.length === 1) return { ok: true, id };
    }
    const d = await day(a.day);
    const n = Number(amount);
    if (d.committed + n > Number(total)) return { ok: false, reason: "total" };
    if (d.kinds[a.kind] + n > Number(kindLimit)) return { ok: false, reason: a.kind };
    return { ok: false, reason: external && extLimit !== HUGE && d.external + n > Number(extLimit) ? "external" : "total" };
  }

  /** Closes a hold once; a second close changes nothing. The real cost is written even when it is more than the hold. */
  async function close(id: string, status: "settled" | "released" | "assumed", costMicro: number | null, basis: Basis | null, units?: Units | null): Promise<boolean> {
    const sums = SPEND_KINDS.map((k) => `"${COL[k]}" = d."${COL[k]}" + CASE WHEN e."kind" = '${k}' THEN e."diff" ELSE 0 END`).join(", ");
    const rows = await db.$queryRawUnsafe<{ day: string }[]>(
      `WITH e AS (
         UPDATE "SpendEntry" SET "status" = $2::text, "costMicro" = COALESCE($3::bigint, "estimateMicro"), "basis" = $4::text, "units" = $5::jsonb, "closedAt" = ${NOW}
         WHERE "id" = $1::text AND "status" = 'held'
         RETURNING "day", "kind", "channel", "estimateMicro", "costMicro" - "estimateMicro" AS "diff"
       )
       UPDATE "SpendDay" d SET "committedMicro" = d."committedMicro" + e."diff", "heldMicro" = d."heldMicro" - e."estimateMicro", ${sums},
         "externalMicro" = d."externalMicro" + CASE WHEN e."channel" <> 'web' THEN e."diff" ELSE 0 END, "updatedAt" = ${NOW}
       FROM e WHERE d."day" = e."day" RETURNING d."day"`,
      id, status, status === "released" ? BigInt(0) : costMicro === null ? null : big(costMicro), basis, units ? JSON.stringify(units) : null
    );
    return rows.length === 1;
  }

  /** a call to a free model, or one that ran while the budget was only being watched: written down in one step */
  async function record(a: HoldAsk, costMicro: number, basis: Basis, units?: Units | null): Promise<void> {
    const h = await hold({ ...a, estimateMicro: costMicro }, { totalMicro: 0, kinds: {}, externalMicro: null }, true);
    if (h.ok) await close(h.id, "settled", costMicro, basis, units);
  }

  /** holds nobody closed (a server that stopped, a call that was never hung up) count in full */
  async function sweep(): Promise<number> {
    const rows = await db.$queryRawUnsafe<{ n: unknown }[]>(
      `WITH e AS (
         UPDATE "SpendEntry" SET "status" = 'assumed', "costMicro" = "estimateMicro", "basis" = 'assumed', "closedAt" = ${NOW}
         WHERE "status" = 'held' AND "expiresAt" < ${NOW} RETURNING "day", "estimateMicro"
       ), s AS (SELECT "day", SUM("estimateMicro")::bigint AS "m" FROM e GROUP BY "day"),
       u AS (UPDATE "SpendDay" d SET "heldMicro" = d."heldMicro" - s."m", "updatedAt" = ${NOW} FROM s WHERE d."day" = s."day" RETURNING 1)
       SELECT (SELECT COUNT(*) FROM e) AS "n", (SELECT COUNT(*) FROM u) AS "days"`
    );
    return Number(rows[0]?.n ?? 0);
  }

  async function noteRefused(day: string): Promise<void> {
    await db.$queryRawUnsafe(`INSERT INTO "SpendDay" AS d ("day","refused","updatedAt") VALUES ($1::text, 1, ${NOW}) ON CONFLICT ("day") DO UPDATE SET "refused" = d."refused" + 1, "updatedAt" = ${NOW} RETURNING "day"`, day);
  }

  async function day(d: string): Promise<DayRow> {
    const r = (await db.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM "SpendDay" WHERE "day" = $1::text`, d))[0] ?? {};
    const num = (k: string) => Number(r[k] ?? 0);
    return { day: d, committed: num("committedMicro"), held: num("heldMicro"), external: num("externalMicro"), refused: num("refused"), kinds: Object.fromEntries(SPEND_KINDS.map((k) => [k, num(COL[k])])) as Record<SpendKind, number> };
  }

  return { hold, close, record, sweep, noteRefused, day };
}
export type SpendLedger = ReturnType<typeof createSpendLedger>;
