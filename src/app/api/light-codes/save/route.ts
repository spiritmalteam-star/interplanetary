import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";

export const maxDuration = 60;

/* ------------------------------------------------------------------ */
/*  LIGHT CODES — the archive. A finished transmission is written      */
/*  here under its owner's id, with the sound itself carried inside    */
/*  the record. The sound engine's CDN links die quietly after a       */
/*  while — the archive does not. A signed-in visitor's music is       */
/*  never lost: not on a new device, not on a fresh sign-in, not       */
/*  when the engine forgets.                                           */
/*                                                                     */
/*  Anonymous passages keep their device-local keeping; the archive    */
/*  opens its doors the moment they sign in.                           */
/* ------------------------------------------------------------------ */

const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // the engine renders minutes, not hours

interface SaveBody {
  title?: string;
  mode?: string;
  intention?: string;
  style?: string | null;
  lyrics?: string | null;
  notes?: string | null;
  duration?: number | null;
  engineId?: string | null;
  sourceUrl?: string | null;
}

async function fetchAudio(
  sourceUrl: string
): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    if (!/^https?:\/\//i.test(sourceUrl)) return null;
    const res = await fetch(sourceUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type && !/audio|octet|mpeg|mp4|video/i.test(type)) return null;
    const len = Number(res.headers.get("content-length") ?? "0");
    if (len > MAX_AUDIO_BYTES) return null;
    const raw = await res.arrayBuffer();
    const copy = new ArrayBuffer(raw.byteLength);
    new Uint8Array(copy).set(new Uint8Array(raw));
    const buf = new Uint8Array(copy);
    if (buf.byteLength === 0 || buf.byteLength > MAX_AUDIO_BYTES) return null;
    return buf;
  } catch {
    return null;
  }
}

function shape(row: {
  id: string;
  createdAt: Date;
}): { id: string; audioUrl: string; createdAt: number; archived: boolean } {
  return {
    id: row.id,
    audioUrl: `/api/light-codes/audio/${row.id}`,
    createdAt: row.createdAt.getTime(),
    archived: true,
  };
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.email.startsWith("anon:")) {
    return NextResponse.json({ error: "The archive opens to signed passages." }, { status: 401 });
  }
  const b = (await req.json().catch(() => null)) as SaveBody | null;
  if (!b || !b.title) {
    return NextResponse.json({ error: "Nothing to keep." }, { status: 400 });
  }

  try {
    /* one keeping per engine generation — asking twice keeps once */
    const engineId = b.engineId ? String(b.engineId) : null;
    if (engineId) {
      const existing = await db.lightCodeTrack.findFirst({
        where: { userId: user.id, engineId },
        select: { id: true, createdAt: true },
      });
      if (existing) return NextResponse.json(shape(existing));
    }

    const sourceUrl = b.sourceUrl ? String(b.sourceUrl) : null;
    let audio: Uint8Array<ArrayBuffer> | null = null;
    if (sourceUrl) audio = await fetchAudio(sourceUrl);

    const row = await db.lightCodeTrack.create({
      data: {
        userId: user.id,
        title: String(b.title).slice(0, 200),
        mode: String(b.mode ?? "light-transmission").slice(0, 60),
        intention: String(b.intention ?? "").slice(0, 1200),
        style: b.style ? String(b.style).slice(0, 2400) : null,
        lyrics: b.lyrics ? String(b.lyrics).slice(0, 2400) : null,
        notes: b.notes ? String(b.notes).slice(0, 1200) : null,
        duration:
          typeof b.duration === "number" && Number.isFinite(b.duration)
            ? Math.round(b.duration)
            : null,
        engineId,
        sourceUrl: sourceUrl ? sourceUrl.slice(0, 1200) : null,
        audio,
        audioStored: audio !== null,
      },
      select: { id: true, createdAt: true },
    });

    return NextResponse.json(shape(row));
  } catch (err) {
    console.error("[light-codes/save] failed:", err);
    return NextResponse.json(
      { error: "The archive could not receive this transmission." },
      { status: 500 }
    );
  }
}
