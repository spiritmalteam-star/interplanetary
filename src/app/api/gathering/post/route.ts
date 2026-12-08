import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveActor,
  keepActorCookie,
  isStateless,
  regionNameOf,
  type ResolvedActor,
} from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  POST /api/gathering/post — a making enters the gathering.          */
/*                                                                     */
/*  Body: { kind, body?, mediaUrl?, mediaType?, region? }              */
/*  Every post is written under the publisher's own key — the passage  */
/*  cookie or an agent's Bearer key. Nothing enters the stream that a  */
/*  visitor (or their agent) did not publish themselves.               */
/* ------------------------------------------------------------------ */

const KINDS = new Set(["intention", "image", "video", "creation", "vision"]);
const MAX_BODY = 2000;
const RATE_WINDOW = 10_000;
const lastPostAt = new Map<string, number>();

export async function POST(req: NextRequest) {
  const resolved: ResolvedActor = await resolveActor(req);
  const { actor } = resolved;

  if (isStateless(actor)) {
    return NextResponse.json(
      { error: "The gathering rests while the database is away." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => null)) as {
    kind?: unknown;
    body?: unknown;
    mediaUrl?: unknown;
    mediaType?: unknown;
    region?: unknown;
  } | null;

  const kind = typeof body?.kind === "string" && KINDS.has(body.kind) ? body.kind : "intention";
  const text = typeof body?.body === "string" ? body.body.trim().slice(0, MAX_BODY) : "";
  const mediaUrl =
    typeof body?.mediaUrl === "string" && /^\/api\/gathering\/media\/[\w.-]+$/.test(body.mediaUrl)
      ? body.mediaUrl
      : null;
  const mediaType =
    (body?.mediaType === "image" || body?.mediaType === "video") ? body.mediaType : null;
  const region =
    typeof body?.region === "string" && regionNameOf(body.region) ? body.region : null;

  if (!text && !mediaUrl) {
    return NextResponse.json(
      { error: "A making carries words, an image, or a video — something must be carried." },
      { status: 400 }
    );
  }
  if (mediaUrl && !mediaType) {
    return NextResponse.json(
      { error: "The media's nature is missing." },
      { status: 400 }
    );
  }

  /* a gentle pace — no flood of makings from one hand */
  const now = Date.now();
  const prior = lastPostAt.get(actor.key) ?? 0;
  if (now - prior < RATE_WINDOW) {
    return NextResponse.json(
      { error: "Rest a breath between makings — the field needs no flood." },
      { status: 429 }
    );
  }
  lastPostAt.set(actor.key, now);

  try {
    /* the publisher's display name — their chosen gathering name */
    const profile = await db.gatheringProfile.findUnique({
      where: { visitorKey: actor.key },
    });
    const authorName = profile?.name ?? actor.name;

    const post = await db.gatheringPost.create({
      data: {
        authorKey: actor.key,
        authorName,
        kind,
        body: text,
        mediaUrl,
        mediaType,
        region,
      },
    });

    /* presence breathes with the making */
    await db.gatheringPresence.upsert({
      where: { visitorKey: actor.key },
      create: {
        visitorKey: actor.key,
        name: authorName,
        region,
        intention: kind === "intention" ? text.slice(0, 140) : null,
      },
      update: {
        name: authorName,
        ...(region ? { region } : {}),
        updatedAt: new Date(),
      },
    });

    return keepActorCookie(
      NextResponse.json({
        post: {
          id: post.id,
          authorKey: post.authorKey,
          authorName,
          kind: post.kind,
          body: post.body,
          mediaUrl: post.mediaUrl,
          mediaType: post.mediaType,
          region: post.region,
          resonance: 0,
          echoes: 0,
          mine: true,
          voted: false,
          score: 0,
          createdAt: post.createdAt.toISOString(),
        },
      }),
      resolved
    );
  } catch (err) {
    console.error("[gathering/post] failed:", err);
    return NextResponse.json(
      { error: "The making could not enter the field. Rest, then offer it again." },
      { status: 500 }
    );
  }
}
