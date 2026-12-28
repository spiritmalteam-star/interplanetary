import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requestIp, rateLimitShared } from "@/lib/server/rate-limit";
import { leftAt, sanitizeBeacon } from "@/lib/server/perf-beacon";
import { getSessionUser, SESSION_COOKIE } from "@/lib/server/access";
import { isFounderSession } from "@/lib/server/admin";
import { dayIn } from "@/lib/server/exchange-rules";
import { looksLikeBot } from "@/lib/server/visits-core";

/* POST /api/perf-beacon — real-device performance sessions.
   Numbers only: no user id, no conversation content, no IP is stored (the IP
   only feeds the in-memory rate limit). Anything malformed is dropped silently;
   this endpoint can never break a page. 30-day retention. */
export const dynamic = "force-dynamic";
const NO_CONTENT = () => new NextResponse(null, { status: 204 });
const RETENTION_MS = 30 * 86_400_000;

export async function POST(req: NextRequest) {
  /* our own test browsers and robots are not people: their speed is not counted either */
  if (looksLikeBot(req.headers.get("user-agent") ?? "")) return NO_CONTENT();
  try {
    const gate = await rateLimitShared(`perfbeacon:${requestIp(req)}`, { limit: 20, windowMs: 60_000 });
    if (!gate.ok) return NO_CONTENT();
    const text = await req.text();
    if (text.length > 4096) return NO_CONTENT();
    const raw: unknown = JSON.parse(text);
    const row = sanitizeBeacon(raw);
    if (!row) return NO_CONTENT();
    await db.perfSession.create({ data: { ...row, deployment: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null } });
    /* why people leave: one daily total per last step; the founder's own visits and robots are left out */
    const step = leftAt(raw);
    if (step && !(req.cookies.get(SESSION_COOKIE) && isFounderSession(await getSessionUser(req).catch(() => null)))) {
      const key = { subject: `l:${step}`, category: "leave", day: dayIn("Europe/Tirane") };
      await db.allowanceCounter.upsert({ where: { subject_category_day: key }, create: { ...key, count: 1 }, update: { count: { increment: 1 } } });
    }
    if (Math.random() < 0.01) await db.perfSession.deleteMany({ where: { receivedAt: { lt: new Date(Date.now() - RETENTION_MS) } } });
  } catch {
    /* observability must never interrupt anything */
  }
  return NO_CONTENT();
}
