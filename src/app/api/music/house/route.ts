import { NextResponse } from "next/server";
import { hallTracks } from "@/lib/server/music/house";

/* GET /api/music/house — the hall's songs for every visitor: the house's songs and the founder's library (founder, 2026-12-13/14). Titles and where to play them; nothing else. */
export const dynamic = "force-dynamic";

export async function GET() {
  const tracks = await hallTracks();
  return NextResponse.json(
    { tracks: tracks.map((t) => ({ id: t.id, title: t.title, url: `/api/music-audio/${t.file}` })) },
    { headers: { "cache-control": "public, max-age=60" } }
  );
}
