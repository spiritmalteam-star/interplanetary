import { NextResponse } from "next/server";
import { effectiveDoors, whopConfig } from "@/lib/server/payments/whop/config";
import { whopSwitches } from "@/lib/server/whop/oauth";

/* GET /api/auth/whop/available — whether the "Continue with Whop" button should show (a yes/no, nothing else) */
export const dynamic = "force-dynamic";

export async function GET() {
  const open = effectiveDoors(whopConfig(), await whopSwitches()).auth;
  return NextResponse.json({ open }, { headers: { "cache-control": "no-store" } });
}
