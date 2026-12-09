import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  LIGHT CODES — the sound itself. One archived transmission, handed  */
/*  back to its one owner. The bytes never leave the archive's own     */
/*  door to anyone else.                                               */
/* ------------------------------------------------------------------ */

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) {
    return new Response("The archive keeps its silence.", { status: 401 });
  }

  try {
    const track = await db.lightCodeTrack.findUnique({
      where: { id },
      select: {
        userId: true,
        audio: true,
        sourceUrl: true,
        audioStored: true,
      },
    });

    /* the archive belongs to its one owner — the same id that made it,
       whether a signed passage or the device's own anonymous keeper */
    if (!track || track.userId !== user.id) {
      return new Response("Not your keeping.", { status: 404 });
    }

    if (track.audioStored && track.audio) {
      const bytes = Buffer.from(track.audio);
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(bytes.byteLength),
          "Cache-Control": "private, max-age=31536000, immutable",
          "Accept-Ranges": "none",
        },
      });
    }

    /* the sound could not be archived (the engine's link had already
       died) — fall back to the engine's own door while it lives */
    if (track.sourceUrl && /^https?:\/\//i.test(track.sourceUrl)) {
      return Response.redirect(track.sourceUrl, 307);
    }

    return new Response("The sound rests elsewhere now.", { status: 404 });
  } catch (err) {
    console.error("[light-codes/audio] failed:", err);
    return new Response("The archive rests a moment.", { status: 500 });
  }
}
