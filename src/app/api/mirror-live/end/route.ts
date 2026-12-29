import { NextRequest, NextResponse } from "next/server";
import { closeLiveCall } from "@/lib/server/spend/live";

/* POST /api/mirror-live/end { line } — a live call was hung up. The time is the server's own (from the key given to now); the browser only
   says "it is over", never how long it was. The line's number is a random secret known to that browser alone. Always answers 204. */
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { line?: unknown } | null;
  if (typeof body?.line === "string" && /^[0-9a-f-]{36}$/.test(body.line)) await closeLiveCall(body.line).catch(() => undefined);
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
