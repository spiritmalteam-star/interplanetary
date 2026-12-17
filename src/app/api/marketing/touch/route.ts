import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared, requestIp } from "@/lib/server/rate-limit";

/* POST /api/marketing/touch { kind: "visit" | "account", source, medium, campaign }
   Campaign tracking (founder, 2026-12-17): a visit from a campaign link is counted; a signed-in account is linked to the
   FIRST campaign that brought it, once (the event id is unique per user). Only the campaign names are stored — no IP, no
   device, no personal data in the event. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const clean = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").slice(0, 64) : "");

export async function POST(req: NextRequest) {
  const gate = await rateLimitShared(`mkt-touch:${requestIp(req)}`, { limit: 30, windowMs: 60_000 });
  if (!gate.ok) return NextResponse.json({ ok: false }, { status: 429, headers: H });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const campaign = clean(b?.campaign);
  if (!campaign) return NextResponse.json({ ok: false }, { status: 400, headers: H });
  const payload = JSON.stringify({ campaign, source: clean(b?.source), medium: clean(b?.medium) });

  if (b?.kind === "account") {
    const user = await getSessionUser(req).catch(() => null);
    if (!user || user.email.startsWith("anon:")) return NextResponse.json({ ok: false }, { status: 401, headers: H });
    try {
      await db.systemEvent.create({ data: { eventId: `mkt-acct-${user.id}`, type: "marketing.account", actorType: "user", actorId: user.id, source: "marketing", payload } });
    } catch {
      /* already linked to its first campaign: first touch wins */
    }
    return NextResponse.json({ ok: true, recorded: true }, { headers: H });
  }

  await db.systemEvent.create({ data: { eventId: `mkt-visit-${randomUUID()}`, type: "marketing.visit", actorType: "user", source: "marketing", payload } }).catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: H });
}
