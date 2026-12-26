import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { derivedCookieKey, ensureSteadySecret, getSessionUser, SESSION_COOKIE } from "@/lib/server/access";
import { isFounderSession } from "@/lib/server/admin";
import { dayIn } from "@/lib/server/exchange-rules";
import { rateLimit, requestIp } from "@/lib/server/rate-limit";
import { looksLikeBot, visitCode } from "@/lib/server/visits-core";

/* POST /api/visit — one page was opened (founder, 2026-12-26: "all new visitors shown at the founder account").
   Kept: a daily one-way code and a count, and the country's daily total. No address, no page, no account, no cookie.
   The founder's own visits are not counted. It can never break a page: every failure is silent. */
export const dynamic = "force-dynamic";
const done = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest) {
  try {
    const agent = req.headers.get("user-agent") ?? "";
    if (looksLikeBot(agent)) return done();
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return done();
    const ip = requestIp(req);
    if (!rateLimit(`visit:${ip}`, { limit: 60, windowMs: 60_000 }).ok) return done();
    if (req.cookies.get(SESSION_COOKIE) && isFounderSession(await getSessionUser(req).catch(() => null))) return done();
    await ensureSteadySecret();
    const day = dayIn("Europe/Tirane");
    const subject = `v:${visitCode(derivedCookieKey("visits-v1"), day, ip, agent)}`;
    const again = await db.allowanceCounter.updateMany({ where: { subject, category: "visit", day }, data: { count: { increment: 1 } } });
    if (again.count > 0) return done();
    await db.allowanceCounter.create({ data: { subject, category: "visit", day, count: 1 } });
    const country = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
    const c = `c:${/^[A-Z]{2}$/.test(country) ? country : "??"}`;
    await db.allowanceCounter.upsert({
      where: { subject_category_day: { subject: c, category: "visit-country", day } },
      create: { subject: c, category: "visit-country", day, count: 1 },
      update: { count: { increment: 1 } },
    });
  } catch {
    /* counting never interrupts anyone */
  }
  return done();
}
