import { NextResponse } from "next/server";
import { whopDoors } from "@/lib/server/whop/oauth";

/* GET /api/auth/whop/available — whether the "Continue with Whop" button should show (a yes/no, nothing else) */
export const dynamic = "force-dynamic";

export async function GET() {
  const open = (await whopDoors()).auth;
  return NextResponse.json({ open }, { headers: { "cache-control": "no-store" } });
}
