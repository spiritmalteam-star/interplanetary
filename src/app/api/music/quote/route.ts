import { NextResponse } from "next/server";
import { perTrackCost } from "@/lib/server/music/job";

/* ------------------------------------------------------------------ */
/*  THE PRICE BEFORE THE SONG — GET /api/music/quote                    */
/*  Read-only: names what one generated track costs, in lights, so the  */
/*  visitor sees the price BEFORE anything is asked of the engine. It   */
/*  moves nothing and reads no account. The charge itself is made (once */
/*  per track) by POST /api/music/generate, which stays authoritative.  */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { perTrack: perTrackCost(), unit: "lights" },
    { headers: { "cache-control": "no-store" } }
  );
}
