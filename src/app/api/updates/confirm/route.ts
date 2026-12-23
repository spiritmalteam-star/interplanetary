import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/server/updates-core";
import { publicOrigin } from "@/app/api/auth/google/callback/route";

/* GET ?t=<token> — the one click that confirms the updates (the token is used once) */
export const dynamic = "force-dynamic";
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function GET(req: NextRequest) {
  const origin = publicOrigin(req.nextUrl.origin);
  const t = req.nextUrl.searchParams.get("t") ?? "";
  let ok = false;
  if (t.length >= 20 && t.length <= 64) {
    const r = await D.updateSubscriber.updateMany({ where: { confirmHash: hashToken(t), status: "pending" }, data: { status: "confirmed", confirmedAt: new Date(), confirmHash: null } }).catch(() => ({ count: 0 }));
    ok = r.count === 1;
  }
  return NextResponse.redirect(`${origin}/updates?subscribed=${ok ? "1" : "0"}`);
}
