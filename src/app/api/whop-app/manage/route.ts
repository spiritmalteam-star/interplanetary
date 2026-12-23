import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { whopConfig } from "@/lib/server/payments/whop/config";
import { manageUrlFor, setCancelAtPeriodEnd } from "@/lib/server/payments/whop/client";
import { viewerMembership, whopViewer } from "@/lib/server/whop/app";

/* POST { action: "cancel" | "restore" | "portal", membershipId } — inside the Whop app. The membership must be the viewer's own.
   Cancel keeps access to the paid-through date; restore reverses it; portal returns Whop's own manage page. No retention steps. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function POST(req: NextRequest) {
  const c = whopConfig();
  if (!c.appEnabled) return NextResponse.json({ error: "The ReflectMe app is not open yet." }, { status: 503, headers: H });
  const v = whopViewer(req.headers);
  if (!v.ok) return NextResponse.json({ error: "Open ReflectMe inside Whop." }, { status: 401, headers: H });
  const body = (await req.json().catch(() => null)) as { action?: string; membershipId?: string } | null;
  const m = await viewerMembership(v.whopUserId, String(body?.membershipId ?? ""));
  if (!m) return NextResponse.json({ error: "Membership not found." }, { status: 404, headers: H });
  if (!c.apiKey) return NextResponse.json({ error: "Whop is not reachable right now. Try again soon." }, { status: 503, headers: H });
  try {
    if (body?.action === "portal") {
      const url = await manageUrlFor(c, m.membershipId);
      return url ? NextResponse.json({ url }, { headers: H }) : NextResponse.json({ error: "Whop did not give a manage page. Open your Whop account to manage it." }, { status: 502, headers: H });
    }
    if (body?.action !== "cancel" && body?.action !== "restore") return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
    const r = await setCancelAtPeriodEnd(c, m.membershipId, body.action === "cancel");
    await D.whopMembership.update({ where: { membershipId: m.membershipId }, data: { cancelAtPeriodEnd: r.cancelAtPeriodEnd, status: r.status || m.status, periodEnd: r.periodEnd ? new Date(r.periodEnd) : m.periodEnd } });
    await db.systemEvent.create({ data: { eventId: `whop:app:${body.action}:${m.membershipId}:${Date.now()}`, type: `whop.app.${body.action}`, actorType: "user", actorId: m.userId ?? null, source: "whop", correlationId: m.membershipId, payload: JSON.stringify({ cancelAtPeriodEnd: r.cancelAtPeriodEnd }), deliveredAt: new Date() } }).catch(() => undefined);
    return NextResponse.json({ ok: true, cancelAtPeriodEnd: r.cancelAtPeriodEnd, accessUntil: r.periodEnd }, { headers: H });
  } catch (e) {
    console.error("[whop-app/manage]", e instanceof Error ? e.message.slice(0, 160) : e);
    return NextResponse.json({ error: "Whop did not confirm the change. Nothing was changed." }, { status: 502, headers: H });
  }
}
