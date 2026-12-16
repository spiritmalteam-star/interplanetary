import { NextRequest, NextResponse } from "next/server";
import { timelinesAllowed } from "@/lib/server/timelines-flag";

/* GET /api/timelines/flag — may this visitor see "Enter the Memory"? */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({ enabled: await timelinesAllowed(req) }, { headers: { "cache-control": "no-store" } });
}
