import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveActor,
  keepActorCookie,
  isStateless,
  regionNameOf,
} from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  /api/gathering/presence — who walks the field now.                 */
/*                                                                     */
/*  POST { region?, intention? } — the walker's own breath (kept       */
/*  alive for seventy seconds; the client re-breathes every 45s).      */
/*  GET — the walkers here now, their names and the regions they       */
/*  stand in, plus each region's intention.                            */
/* ------------------------------------------------------------------ */

const ALIVE_MS = 70_000;

export async function POST(req: NextRequest) {
  const resolved = await resolveActor(req);
  const { actor } = resolved;
  if (isStateless(actor)) {
    return NextResponse.json({ ok: true, stateless: true });
  }
  const body = (await req.json().catch(() => null)) as {
    region?: unknown;
    intention?: unknown;
  } | null;
  const region =
    typeof body?.region === "string" && regionNameOf(body.region) ? body.region : null;
  /* THE INTENTION'S OWN LAW — an intention that is not spoken is never
     erased: only a POST that carries the field (even as null, a chosen
     clearing) may retune it. The plain heartbeat (region only) leaves
     the region's intention breathing. */
  const intentionGiven = body !== null && body !== undefined && "intention" in body;
  const intention = intentionGiven && typeof body.intention === "string" && body.intention.trim()
    ? body.intention.trim().slice(0, 140)
    : intentionGiven
      ? null
      : undefined;

  try {
    const profile = await db.gatheringProfile.findUnique({
      where: { visitorKey: actor.key },
    });
    const name = profile?.name ?? actor.name;
    await db.gatheringPresence.upsert({
      where: { visitorKey: actor.key },
      create: { visitorKey: actor.key, name, region, intention: intention ?? null },
      update: {
        name,
        ...(body ? { region } : {}),
        ...(intention !== undefined ? { intention } : {}),
        updatedAt: new Date(),
      },
    });
    return keepActorCookie(NextResponse.json({ ok: true }), resolved);
  } catch (err) {
    console.error("[gathering/presence POST] failed:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const since = new Date(Date.now() - ALIVE_MS);
    const walkers = await db.gatheringPresence.findMany({
      where: { updatedAt: { gte: since } },
      orderBy: { updatedAt: "desc" },
      take: 60,
    });
    return NextResponse.json(
      {
        hereNow: walkers.length,
        walkers: walkers.map((w) => ({
          name: w.name,
          region: w.region,
          intention: w.intention,
        })),
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (err) {
    console.error("[gathering/presence GET] failed:", err);
    return NextResponse.json({ hereNow: 0, walkers: [] }, { status: 500 });
  }
}
