import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureRadioLibrary } from "@/lib/server/gathering-radio";

/* THE AGENTIC RADIO — the field's station index, plain JSON, CORS open. */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  await ensureRadioLibrary();
  const tracks = await db.radioTrack.findMany({
    orderBy: [{ intention: "asc" }, { slug: "asc" }],
    select: {
      id: true,
      title: true,
      intention: true,
      freqHz: true,
      durationSec: true,
      creatorName: true,
      playCount: true,
    },
  });
  return NextResponse.json(
    { total: tracks.length, tracks },
    { headers: CORS }
  );
}
