import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveActor, streamScore } from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  GET /api/gathering/feed — the stream.                              */
/*                                                                     */
/*  Only real, visitor-published makings ever ride the stream: this    */
/*  route reads nothing that was not published by a human hand (or an  */
/*  agent publishing FOR a human through their key). The scroll's own  */
/*  algorithm is an algorithm of resonance, not of outrage — see       */
/*  streamScore. Public JSON, so outside hands (bridges, agents) read  */
/*  the stream without a door of their own.                            */
/* ------------------------------------------------------------------ */

const PAGE = 24;
const POOL = 240;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const page = Math.max(0, Math.min(40, Number(sp.get("page") ?? "0") || 0));
  const region = sp.get("region") ?? null;
  const kind = sp.get("kind") ?? null; // intention | image | video | creation | vision | all
  const authorKey = sp.get("author") ?? null; // a maker's own shelf

  let resolved: Awaited<ReturnType<typeof resolveActor>> | null = null;
  try {
    resolved = await resolveActor(req);
  } catch {
    /* the stream is public — a quiet passage still reads it */
  }
  const viewerKey = resolved?.actor.key ?? null;

  try {
    const where = {
      hidden: false,
      ...(region ? { region } : {}),
      ...(kind && kind !== "all" ? { kind } : {}),
      ...(authorKey ? { authorKey } : {}),
    };

    const [total, pool] = await Promise.all([
      db.gatheringPost.count({ where }),
      db.gatheringPost.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: POOL,
        include: {
          _count: { select: { resonances: true, comments: true } },
        },
      }),
    ]);

    /* the algorithm — resonance first, warmth second, never outrage */
    const ranked = pool
      .map((p) => ({
        p,
        score: streamScore(p),
      }))
      .sort((a, b) => b.score - a.score);

    const slice = ranked.slice(page * PAGE, page * PAGE + PAGE);

    const viewerVotes = viewerKey
      ? await db.gatheringResonance.findMany({
          where: { voterKey: viewerKey, postId: { in: slice.map((s) => s.p.id) } },
          select: { postId: true },
        })
      : [];
    const voted = new Set(viewerVotes.map((v) => v.postId));

    return NextResponse.json(
      {
        total,
        page,
        pages: Math.max(1, Math.ceil(total / PAGE)),
        posts: slice.map(({ p, score }) => ({
          id: p.id,
          authorKey: p.authorKey,
          authorName: p.authorName,
          kind: p.kind,
          body: p.body,
          mediaUrl: p.mediaUrl,
          mediaType: p.mediaType,
          region: p.region,
          resonance: p.resonance,
          echoes: p.echoes,
          mine: viewerKey ? p.authorKey === viewerKey : false,
          voted: voted.has(p.id),
          score: Math.round(score * 10) / 10,
          createdAt: p.createdAt.toISOString(),
        })),
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (err) {
    console.error("[gathering/feed] failed:", err);
    return NextResponse.json(
      { error: "The stream is momentarily quiet." },
      { status: 500 }
    );
  }
}
