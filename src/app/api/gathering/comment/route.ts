import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveActor, keepActorCookie, isStateless } from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  /api/gathering/comment — the echoes beneath a making.              */
/*                                                                     */
/*  GET  ?postId=… — the making's echoes, oldest last.                 */
/*  POST { postId, body } — one echo, written under the speaker's key. */
/* ------------------------------------------------------------------ */

const MAX_BODY = 500;

export async function GET(req: NextRequest) {
  const postId = req.nextUrl.searchParams.get("postId");
  if (!postId) {
    return NextResponse.json({ error: "Which making do the echoes belong to?" }, { status: 400 });
  }
  try {
    const echoes = await db.gatheringComment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      take: 100,
    });
    return NextResponse.json({
      echoes: echoes.map((e) => ({
        id: e.id,
        authorName: e.authorName,
        body: e.body,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[gathering/comment GET] failed:", err);
    return NextResponse.json({ error: "The echoes are momentarily quiet." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const resolved = await resolveActor(req);
  const { actor } = resolved;
  if (isStateless(actor)) {
    return NextResponse.json(
      { error: "The echoes rest while the database is away." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    postId?: unknown;
    body?: unknown;
  } | null;
  const postId = typeof body?.postId === "string" ? body.postId : null;
  const text = typeof body?.body === "string" ? body.body.trim().slice(0, MAX_BODY) : "";
  if (!postId || !text) {
    return NextResponse.json(
      { error: "An echo carries a making and a word." },
      { status: 400 }
    );
  }

  try {
    const profile = await db.gatheringProfile.findUnique({
      where: { visitorKey: actor.key },
    });
    const authorName = profile?.name ?? actor.name;
    const echo = await db.gatheringComment.create({
      data: { postId, authorKey: actor.key, authorName, body: text },
    });
    await db.gatheringPost.update({
      where: { id: postId },
      data: { echoes: { increment: 1 } },
    });
    return keepActorCookie(
      NextResponse.json({
        echo: {
          id: echo.id,
          authorName,
          body: echo.body,
          createdAt: echo.createdAt.toISOString(),
        },
      }),
      resolved
    );
  } catch (err) {
    console.error("[gathering/comment POST] failed:", err);
    return NextResponse.json(
      { error: "The echo could not land. Rest, then speak again." },
      { status: 500 }
    );
  }
}
