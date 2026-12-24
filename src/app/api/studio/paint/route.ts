import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { meterRoute } from "@/lib/server/meter";
import { paintOne } from "@/lib/server/illustrate";
import { NO_STORE, studioEnabled, studioRole } from "@/lib/server/studio/server";
import { scenePrompt } from "@/lib/server/studio/mini-book";

/* POST /api/studio/paint — one full-size scene for a Studio film (founder, 2026-12-24). The founder and the co-founders only,
   behind the Studio's own switch; metered and recorded like every illustration. */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const metered = meterRoute("illustrate", async (req) => {
  const b = (await req.json().catch(() => null)) as { scene?: unknown; style?: unknown; cast?: unknown; vertical?: unknown } | null;
  const scene = typeof b?.scene === "string" ? b.scene.trim().slice(0, 1200) : "";
  if (!scene) return NextResponse.json({ error: "A scene is required." }, { status: 400, headers: NO_STORE });
  const cast = Array.isArray(b?.cast) ? b.cast.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 300)).slice(0, 8) : [];
  const vertical = b?.vertical === true;
  try {
    const out = await paintOne(scenePrompt({ scene, style: typeof b?.style === "string" ? b.style : undefined, cast, vertical }), vertical ? "9:16" : "16:9", AbortSignal.timeout(100_000));
    const jpeg = await sharp(out.bytes).jpeg({ quality: 90 }).toBuffer();
    return NextResponse.json({ mimeType: "image/jpeg", data: jpeg.toString("base64") }, { headers: NO_STORE });
  } catch (err) {
    console.error("[studio/paint]", err instanceof Error ? err.message.slice(0, 200) : "error");
    return NextResponse.json({ error: "The picture could not be painted just now." }, { status: 502, headers: NO_STORE });
  }
});

export async function POST(req: NextRequest) {
  const closed = NextResponse.json({ error: "Not found." }, { status: 404, headers: NO_STORE });
  if (!studioEnabled()) return closed;
  const me = await getSessionUser(req).catch(() => null);
  if (!me || me.via !== "google") return closed;
  const row = await db.user.findUnique({ where: { id: me.id }, select: { email: true, role: true, googleSub: true } }).catch(() => null);
  if (!studioRole(row)) return closed;
  return metered(req);
}
