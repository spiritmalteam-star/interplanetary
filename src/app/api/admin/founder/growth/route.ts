import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { dayIn } from "@/lib/server/exchange-rules";
import { lastDays } from "@/lib/server/visits-core";

/* GET /api/admin/founder/growth?days=7|30|90 — visitors and registrations, for the founder only (everyone else gets 404).
   Visitors come from the house's own daily count; registrations from the accounts themselves. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const TZ = "Europe/Tirane";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Not found" }, { status: 404, headers: H });
  const asked = Number(req.nextUrl.searchParams.get("days"));
  const span = [7, 30, 90].includes(asked) ? asked : 7;
  const days = lastDays(span, dayIn(TZ));
  const real = { NOT: { email: { startsWith: "anon:" } } };
  try {
    const [visits, countries, first, users, total, latest] = await Promise.all([
      db.allowanceCounter.groupBy({ by: ["day"], where: { category: "visit", day: { gte: days[0] } }, _count: { _all: true }, _sum: { count: true } }),
      db.allowanceCounter.groupBy({ by: ["subject"], where: { category: "visit-country", day: { gte: days[0] } }, _sum: { count: true } }),
      db.allowanceCounter.findFirst({ where: { category: "visit" }, orderBy: { day: "asc" }, select: { day: true } }),
      /* one extra day at the edge, so the founder's own midnight decides which day an account belongs to */
      db.user.findMany({ where: { ...real, createdAt: { gte: new Date(Date.parse(`${days[0]}T00:00:00Z`) - 86_400_000) } }, select: { createdAt: true } }),
      db.user.count({ where: real }),
      db.user.findMany({ where: real, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, name: true, email: true, provider: true, createdAt: true, emailVerifiedAt: true } }),
    ]);
    const signups = new Map<string, number>();
    for (const u of users) {
      const d = dayIn(TZ, u.createdAt);
      signups.set(d, (signups.get(d) ?? 0) + 1);
    }
    const used = await db.usageEvent.groupBy({ by: ["userId"], where: { userId: { in: latest.map((u) => u.id) } }, _count: { _all: true }, _max: { createdAt: true } });
    const useOf = new Map(used.map((u) => [u.userId, u]));
    const visitOf = new Map(visits.map((v) => [v.day, v]));
    return NextResponse.json(
      {
        generatedAt: new Date().toISOString(),
        countingSince: first?.day ?? null,
        totalRegistered: total,
        days: days.map((day) => ({ day, visitors: visitOf.get(day)?._count._all ?? 0, views: visitOf.get(day)?._sum.count ?? 0, signups: signups.get(day) ?? 0 })),
        countries: countries.map((c) => ({ code: c.subject.slice(2), visitors: c._sum.count ?? 0 })).sort((a, b) => b.visitors - a.visitors).slice(0, 12),
        latest: latest.map(({ id, ...u }) => ({ ...u, requests: useOf.get(id)?._count._all ?? 0, lastUsed: useOf.get(id)?._max.createdAt ?? null })),
      },
      { headers: H }
    );
  } catch (e) {
    console.error("[founder/growth]", e instanceof Error ? e.message.slice(0, 200) : e);
    return NextResponse.json({ error: "The numbers could not be read just now." }, { status: 503, headers: H });
  }
}
