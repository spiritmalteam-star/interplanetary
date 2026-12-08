import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveActor, keepActorCookie, isStateless } from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  POST /api/gathering/resonate — the gathering's touch.              */
/*                                                                     */
/*  Body: { postId }. One resonance per maker per making — a second    */
/*  touch takes the first back (the toggle law).                       */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  const resolved = await resolveActor(req);
  const { actor } = resolved;
  if (isStateless(actor)) {
    return NextResponse.json(
      { error: "The field rests while the database is away." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => null)) as { postId?: unknown } | null;
  const postId = typeof body?.postId === "string" ? body.postId : null;
  if (!postId) {
    return NextResponse.json({ error: "Which making does the touch land on?" }, { status: 400 });
  }

  try {
    const existing = await db.gatheringResonance.findUnique({
      where: { postId_voterKey: { postId, voterKey: actor.key } },
    });

    if (existing) {
      await db.gatheringResonance.delete({ where: { id: existing.id } });
      await db.gatheringPost.update({
        where: { id: postId },
        data: { resonance: { decrement: 1 } },
      });
      const post = await db.gatheringPost.findUnique({
        where: { id: postId },
        select: { resonance: true },
      });
      return keepActorCookie(
        NextResponse.json({ voted: false, resonance: Math.max(0, post?.resonance ?? 0) }),
        resolved
      );
    }

    await db.gatheringResonance.create({ data: { postId, voterKey: actor.key } });
    await db.gatheringPost.update({
      where: { id: postId },
      data: { resonance: { increment: 1 } },
    });
    const post = await db.gatheringPost.findUnique({
      where: { id: postId },
      select: { resonance: true },
    });
    return keepActorCookie(
      NextResponse.json({ voted: true, resonance: post?.resonance ?? 0 }),
      resolved
    );
  } catch (err) {
    console.error("[gathering/resonate] failed:", err);
    return NextResponse.json(
      { error: "The touch could not land. Rest, then try again." },
      { status: 500 }
    );
  }
}
