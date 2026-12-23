import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/server/updates-core";
import { publicOrigin } from "@/app/api/auth/google/callback/route";

/* GET or POST ?t=<token> — one-click unsubscribe (POST also serves mail apps' List-Unsubscribe-Post). Nothing else is asked. */
export const dynamic = "force-dynamic";
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function off(t: string) {
  if (t.length < 20 || t.length > 64) return false;
  const r = await D.updateSubscriber.updateMany({ where: { unsubscribeHash: hashToken(t), status: { not: "unsubscribed" } }, data: { status: "unsubscribed", unsubscribedAt: new Date(), confirmHash: null } }).catch(() => ({ count: 0 }));
  return r.count === 1;
}

export async function GET(req: NextRequest) {
  await off(req.nextUrl.searchParams.get("t") ?? "");
  return NextResponse.redirect(`${publicOrigin(req.nextUrl.origin)}/updates?unsubscribed=1`);
}

export async function POST(req: NextRequest) {
  await off(req.nextUrl.searchParams.get("t") ?? "");
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
