import { NextResponse } from "next/server";
import { publishedTracks, readHouse } from "@/lib/server/music/house";

/* GET /api/music/house — the hall's own songs, for every visitor (founder, 2026-12-13). Titles and where to play them; nothing else. */
export const dynamic = "force-dynamic";

export async function GET() {
  const tracks = publishedTracks(await readHouse());
  return NextResponse.json(
    { tracks: tracks.map((t) => ({ id: t.id, title: t.title, url: `/api/music-audio/${t.file}` })) },
    { headers: { "cache-control": "public, max-age=60" } }
  );
}
