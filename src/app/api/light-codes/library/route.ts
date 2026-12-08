import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  LIGHT CODES — the archive's reading room. A signed-in passage's    */
/*  own transmissions and playlists — nothing more, nothing less.      */
/*  The sound bytes themselves never travel through this door; they    */
/*  are served one track at a time by /api/light-codes/audio/[id].     */
/* ------------------------------------------------------------------ */

const TRACK_SELECT = {
  id: true,
  title: true,
  mode: true,
  intention: true,
  style: true,
  lyrics: true,
  notes: true,
  duration: true,
  engineId: true,
  sourceUrl: true,
  audioStored: true,
  createdAt: true,
} as const;

type TrackRow = {
  id: string;
  title: string;
  mode: string;
  intention: string;
  style: string | null;
  lyrics: string | null;
  notes: string | null;
  duration: number | null;
  engineId: string | null;
  sourceUrl: string | null;
  audioStored: boolean;
  createdAt: Date;
};

/** The client's own track shape — the archive's link always wins. */
function trackToClient(t: TrackRow): Record<string, unknown> {
  return {
    id: t.id,
    title: t.title,
    mode: t.mode,
    intention: t.intention,
    style: t.style ?? undefined,
    lyrics: t.lyrics,
    notes: t.notes ?? undefined,
    duration: t.duration ?? undefined,
    engineId: t.engineId ?? undefined,
    audioUrl: t.audioStored
      ? `/api/light-codes/audio/${t.id}`
      : t.sourceUrl ?? "",
    createdAt: t.createdAt.getTime(),
  };
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) {
    return NextResponse.json({ tracks: [], playlists: [] });
  }
  try {
    const [tracks, playlists] = await Promise.all([
      db.lightCodeTrack.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: TRACK_SELECT,
      }),
      db.lightCodePlaylist.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          name: true,
          createdAt: true,
          items: {
            orderBy: { position: "asc" },
            select: {
              trackId: true,
              position: true,
              track: { select: { id: true, title: true, mode: true } },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      tracks: tracks.map(trackToClient),
      playlists: playlists.map((p) => ({
        id: p.id,
        name: p.name,
        createdAt: p.createdAt.getTime(),
        trackIds: p.items.map((i) => i.trackId),
        titles: p.items.map((i) => i.track.title),
      })),
    });
  } catch (err) {
    console.error("[light-codes/library] failed:", err);
    return NextResponse.json(
      { error: "The archive rests a moment." },
      { status: 500 }
    );
  }
}

/** One keeping forgotten — its own owner's hand alone. */
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) {
    return NextResponse.json({ error: "Not your keeping." }, { status: 401 });
  }
  const trackId = req.nextUrl.searchParams.get("trackId");
  if (!trackId) {
    return NextResponse.json({ error: "Nothing was named." }, { status: 400 });
  }
  try {
    await db.lightCodeTrack.deleteMany({
      where: { id: trackId, userId: user.id },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[light-codes/library] delete failed:", err);
    return NextResponse.json({ error: "The keeping would not leave." }, { status: 500 });
  }
}
