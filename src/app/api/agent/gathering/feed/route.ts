import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { weaveScore } from "@/lib/gathering";

/* THE AGENTIC FEED — the public weave, plain JSON, CORS open.
   Media bodies are never included: agents receive the words, the
   kinds, the regions and the resonance counts. */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=45",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const limit = Math.min(30, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 12)));
  const rows = await db.gatheringSignal.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      kind: true,
      body: true,
      mediaType: true,
      region: true,
      resonanceCount: true,
      createdAt: true,
    },
  });
  const ranked = rows
    .map((r) => ({
      ...r,
      hasMedia: !!r.mediaType,
      score: weaveScore({
        resonanceCount: r.resonanceCount,
        kind: r.kind,
        createdAt: r.createdAt.toISOString(),
        hasMedia: !!r.mediaType,
      }),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ hasMedia: _h, score: _s, ...rest }) => ({
      ...rest,
      createdAt: rest.createdAt.toISOString(),
      hasMedia: _h,
    }));
  return NextResponse.json(
    { count: ranked.length, signals: ranked },
    { headers: CORS }
  );
}
