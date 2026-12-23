import { NextRequest, NextResponse } from "next/server";
import { whopConfig } from "@/lib/server/payments/whop/config";
import { appStatus, whopViewer } from "@/lib/server/whop/app";

/* GET /api/whop-app/me — the ReflectMe app inside Whop: the verified viewer's own membership, credits, renewal, categories and connection.
   Identity comes ONLY from Whop's signed x-whop-user-token (checked on every request); nothing is stored from it. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!whopConfig().appEnabled) return NextResponse.json({ error: "The ReflectMe app is not open yet." }, { status: 503, headers: H });
  const v = whopViewer(req.headers);
  if (!v.ok) return NextResponse.json({ error: "Open ReflectMe inside Whop.", code: v.reason }, { status: 401, headers: H });
  return NextResponse.json(await appStatus(v.whopUserId), { headers: H });
}
