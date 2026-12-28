import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { dayIn } from "@/lib/server/exchange-rules";
import { findings, MIN, type Feature, type Members, type Screen } from "@/lib/server/insights-core";
import { lastDays } from "@/lib/server/visits-core";

/* GET /api/admin/founder/insights?days=7|30 — why people leave, what is slow, what fails (founder only; everyone else gets 404).
   Totals only: no account, name, email or message leaves this route. Postgres queries. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const span = req.nextUrl.searchParams.get("days") === "7" ? 7 : 30;
  const days = lastDays(span, dayIn("Europe/Tirane"));
  const from = new Date(Date.parse(`${days[0]}T00:00:00Z`));
  try {
    const [left, since, screens, features, members] = await Promise.all([
      db.allowanceCounter.groupBy({ by: ["subject"], where: { category: "leave", day: { gte: days[0] } }, _sum: { count: true } }),
      db.allowanceCounter.findFirst({ where: { category: "leave" }, orderBy: { day: "asc" }, select: { day: true } }),
      db.$queryRaw<Screen[]>`
        SELECT CASE WHEN "deviceClass" LIKE 'mobile%' THEN 'mobile' ELSE 'desktop' END AS device, count(*)::int AS sessions,
          (count(*) FILTER (WHERE "durationMs" < 10000))::int AS short,
          (percentile_cont(0.75) WITHIN GROUP (ORDER BY "lcpMs"))::float8 AS lcp,
          (percentile_cont(0.75) WITHIN GROUP (ORDER BY "inpMs"))::float8 AS inp,
          (count(*) FILTER (WHERE kind = 'abnormal' AND "visibleAtEnd" AND ("lagMaxMs" > 5000 OR "longTaskWorstMs" > 3000)))::int AS stopped,
          coalesce(sum("jsErrors"), 0)::int AS errors
        FROM "PerfSession" WHERE "receivedAt" >= ${from} GROUP BY 1 ORDER BY 2 DESC`,
      db.$queryRaw<Feature[]>`
        SELECT operation AS name, count(*)::int AS n, (count(*) FILTER (WHERE NOT success))::int AS failed,
          (percentile_cont(0.5) WITHIN GROUP (ORDER BY "latencyMs"))::float8 AS p50,
          (percentile_cont(0.95) WITHIN GROUP (ORDER BY "latencyMs"))::float8 AS p95
        FROM "UsageEvent" WHERE "createdAt" >= ${from} AND operation NOT IN ('processes-list', 'account_settings')
        GROUP BY 1 ORDER BY 2 DESC LIMIT 20`,
      db.$queryRaw<Members[]>`
        SELECT count(*)::int AS joined, (count(*) FILTER (WHERE ok))::int AS confirmed, (count(*) FILTER (WHERE used > 0))::int AS asked,
          (count(*) FILTER (WHERE used > 1))::int AS returned
        FROM (SELECT u."emailVerifiedAt" IS NOT NULL OR u.provider <> 'email' AS ok, count(DISTINCT date_trunc('day', e."createdAt")) AS used
          FROM "User" u LEFT JOIN "UsageEvent" e ON e."userId" = u.id
          WHERE u."createdAt" >= ${from} AND u.role <> 'ADMIN' AND u.email NOT LIKE 'anon:%' AND u.email NOT LIKE '%@wanderer.reflectme.local'
          GROUP BY u.id) x`,
    ]);
    const leaves = left.map((l) => ({ step: l.subject.slice(2), n: l._sum.count ?? 0 })).sort((a, b) => b.n - a.n);
    const d = { leaves, screens, features, members: members[0] ?? { joined: 0, confirmed: 0, asked: 0, returned: 0 } };
    return NextResponse.json({ generatedAt: new Date().toISOString(), days: span, min: MIN, leavingSince: since?.day ?? null, ...d, findings: findings(d) }, { headers: H });
  } catch (e) {
    console.error("[founder/insights]", e instanceof Error ? e.message.slice(0, 200) : e);
    return NextResponse.json({ error: "The numbers could not be read just now." }, { status: 503, headers: H });
  }
}
