import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  LIGHT CODES — playlists. A passage gathers its transmissions       */
/*  into named circles: a morning's calm, a night's rest, a star's     */
/*  memory. Every circle belongs to its one owner.                     */
/*                                                                     */
/*  POST { action: "create" | "add" | "removeItem" | "delete", ... }   */
/* ------------------------------------------------------------------ */

async function readPlaylists(userId: string) {
  const playlists = await db.lightCodePlaylist.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      createdAt: true,
      items: {
        orderBy: { position: "asc" },
        select: { trackId: true, position: true, track: { select: { title: true } } },
      },
    },
  });
  return playlists.map((p) => ({
    id: p.id,
    name: p.name,
    createdAt: p.createdAt.getTime(),
    trackIds: p.items.map((i) => i.trackId),
    titles: p.items.map((i) => i.track.title),
  }));
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) {
    return NextResponse.json({ error: "The circles open to signed passages." }, { status: 401 });
  }
  const b = (await req.json().catch(() => null)) as {
    action?: string;
    name?: string;
    playlistId?: string;
    trackId?: string;
  } | null;
  if (!b?.action) {
    return NextResponse.json({ error: "Nothing was asked." }, { status: 400 });
  }

  try {
    if (b.action === "create") {
      const name = String(b.name ?? "").trim().slice(0, 80);
      if (!name) {
        return NextResponse.json({ error: "A circle needs a name." }, { status: 400 });
      }
      await db.lightCodePlaylist.create({
        data: { userId: user.id, name },
      });
      return NextResponse.json({ ok: true, playlists: await readPlaylists(user.id) });
    }

    if (b.action === "add") {
      if (!b.playlistId || !b.trackId) {
        return NextResponse.json({ error: "Nothing was named." }, { status: 400 });
      }
      const [playlist, track] = await Promise.all([
        db.lightCodePlaylist.findFirst({
          where: { id: b.playlistId, userId: user.id },
          select: { id: true },
        }),
        db.lightCodeTrack.findFirst({
          where: { id: b.trackId, userId: user.id },
          select: { id: true },
        }),
      ]);
      if (!playlist || !track) {
        return NextResponse.json({ error: "Not your keeping." }, { status: 404 });
      }
      const count = await db.lightCodePlaylistItem.count({
        where: { playlistId: playlist.id },
      });
      await db.lightCodePlaylistItem.upsert({
        where: {
          playlistId_trackId: { playlistId: playlist.id, trackId: track.id },
        },
        create: { playlistId: playlist.id, trackId: track.id, position: count },
        update: { position: count },
      });
      return NextResponse.json({ ok: true, playlists: await readPlaylists(user.id) });
    }

    if (b.action === "removeItem") {
      if (!b.playlistId || !b.trackId) {
        return NextResponse.json({ error: "Nothing was named." }, { status: 400 });
      }
      const owned = await db.lightCodePlaylist.findFirst({
        where: { id: b.playlistId, userId: user.id },
        select: { id: true },
      });
      if (!owned) {
        return NextResponse.json({ error: "Not your keeping." }, { status: 404 });
      }
      await db.lightCodePlaylistItem.deleteMany({
        where: { playlistId: owned.id, trackId: b.trackId },
      });
      return NextResponse.json({ ok: true, playlists: await readPlaylists(user.id) });
    }

    if (b.action === "delete") {
      if (!b.playlistId) {
        return NextResponse.json({ error: "Nothing was named." }, { status: 400 });
      }
      await db.lightCodePlaylist.deleteMany({
        where: { id: b.playlistId, userId: user.id },
      });
      return NextResponse.json({ ok: true, playlists: await readPlaylists(user.id) });
    }

    return NextResponse.json({ error: "The circle did not understand." }, { status: 400 });
  } catch (err) {
    console.error("[light-codes/playlists] failed:", err);
    return NextResponse.json(
      { error: "The circles rest a moment." },
      { status: 500 }
    );
  }
}
