import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveActor,
  keepActorCookie,
  isStateless,
  regionNameOf,
  astralName,
} from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  /api/gathering/profile — the gatherer's own room.                  */
/*                                                                     */
/*  GET — the profile as it stands (identity, bio, region, settings).  */
/*  POST — the gatherer retunes it: { name?, bio?, avatarSeed?,        */
/*  region?, showRegion?, radioAutoplay? }.                            */
/* ------------------------------------------------------------------ */

const MAX_NAME = 40;
const MAX_BIO = 400;

async function profilePayload(actorKey: string, fallbackName: string, signedIn: boolean) {
  const profile = await db.gatheringProfile.upsert({
    where: { visitorKey: actorKey },
    create: { visitorKey: actorKey, name: fallbackName },
    update: {},
  });
  const [posts, received, given, echoes] = await Promise.all([
    db.gatheringPost.count({ where: { authorKey: actorKey, hidden: false } }),
    db.gatheringResonance.count({ where: { post: { authorKey: actorKey } } }),
    db.gatheringResonance.count({ where: { voterKey: actorKey } }),
    db.gatheringComment.count({ where: { post: { authorKey: actorKey } } }),
  ]);
  return {
    identity: {
      key: actorKey,
      name: profile.name,
      signedIn,
      avatarSeed: profile.avatarSeed,
      bio: profile.bio ?? "",
      region: profile.region,
      showRegion: profile.showRegion,
      radioAutoplay: profile.radioAutoplay,
    },
    stats: {
      posts,
      resonanceReceived: received,
      resonanceGiven: given,
      echoes,
      since: profile.updatedAt.toISOString(),
    },
  };
}

export async function GET(req: NextRequest) {
  const resolved = await resolveActor(req);
  const { actor } = resolved;
  if (isStateless(actor)) {
    return NextResponse.json({ stateless: true });
  }
  try {
    return keepActorCookie(
      NextResponse.json(await profilePayload(actor.key, actor.name, actor.signedIn)),
      resolved
    );
  } catch (err) {
    console.error("[gathering/profile GET] failed:", err);
    return NextResponse.json({ error: "The profile room is momentarily quiet." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const resolved = await resolveActor(req);
  const { actor } = resolved;
  if (isStateless(actor)) {
    return NextResponse.json(
      { error: "The profile rests while the database is away." },
      { status: 503 }
    );
  }
  const body = (await req.json().catch(() => null)) as {
    name?: unknown;
    bio?: unknown;
    avatarSeed?: unknown;
    region?: unknown;
    showRegion?: unknown;
    radioAutoplay?: unknown;
  } | null;

  try {
    const existing = await db.gatheringProfile.upsert({
      where: { visitorKey: actor.key },
      create: { visitorKey: actor.key, name: actor.name },
      update: {},
    });
    const data: {
      name?: string;
      bio?: string | null;
      avatarSeed?: number;
      region?: string | null;
      showRegion?: boolean;
      radioAutoplay?: boolean;
    } = {};
    if (typeof body?.name === "string" && body.name.trim()) {
      data.name = body.name.trim().slice(0, MAX_NAME);
    }
    if (typeof body?.bio === "string") {
      data.bio = body.bio.trim().slice(0, MAX_BIO);
    }
    if (typeof body?.avatarSeed === "number" && Number.isFinite(body.avatarSeed)) {
      data.avatarSeed = Math.abs(Math.floor(body.avatarSeed)) % 1_000_000;
    }
    if (body?.region === null) data.region = null;
    else if (typeof body?.region === "string" && regionNameOf(body.region)) {
      data.region = body.region;
    }
    if (typeof body?.showRegion === "boolean") data.showRegion = body.showRegion;
    if (typeof body?.radioAutoplay === "boolean") data.radioAutoplay = body.radioAutoplay;

    await db.gatheringProfile.update({ where: { visitorKey: actor.key }, data });
    /* the astral name returns when the chosen name is cleared */
    const fresh = await db.gatheringProfile.findUnique({
      where: { visitorKey: actor.key },
    });
    if (!fresh?.name) {
      await db.gatheringProfile.update({
        where: { visitorKey: actor.key },
        data: { name: astralName(actor.key) },
      });
    }
    return keepActorCookie(
      NextResponse.json(await profilePayload(actor.key, actor.name, actor.signedIn)),
      resolved
    );
  } catch (err) {
    console.error("[gathering/profile POST] failed:", err);
    return NextResponse.json(
      { error: "The retuning could not be kept. Rest, then try again." },
      { status: 500 }
    );
  }
}
